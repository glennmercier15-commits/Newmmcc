import { useRoute, useLocation } from "wouter";
import { useOrders } from "@/hooks/use-orders";
import { Loader2, ChevronLeft, ChevronDown, ChevronUp, Copy, Check, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatDateTime } from "@/lib/date-utils";

function statusLabel(s: string) {
  if (s === "pending") return "pending";
  if (s === "waiting_payment") return "unpaid";
  if (s === "delivering") return "delivered";
  if (s === "fulfilled") return "delivered";
  if (s === "refunded") return "refunded";
  if (s === "replaced") return "replaced";
  return s;
}

function statusColor(s: string) {
  if (s === "fulfilled" || s === "delivering") return "text-[#15803d]";
  if (s === "replaced") return "text-[#6d28d9]";
  if (s === "waiting_payment") return "text-[#b91c1c]";
  if (s === "refunded") return "text-[#b45309]";
  return "text-[#0369a1]";
}

function parseDeliveryMap(raw: string | null | undefined): Record<string, string> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, string>;
  } catch {}
  return null;
}

export default function OrderDetailPageNew() {
  const [, params] = useRoute("/order/:id");
  const [, setLocation] = useLocation();
  const { data: orders } = useOrders();
  const [activeTab, setActiveTab] = useState<"info" | "products">("info");
  const [stockVisible, setStockVisible] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<Record<string, boolean>>({});
  const [liveCheckResult, setLiveCheckResult] = useState<{ live: boolean; message: string } | null>(null);
  const { toast } = useToast();

  const liveCheckMutation = useMutation({
    mutationFn: async (orderId: number) => {
      const res = await apiRequest("POST", `/api/orders/${orderId}/live-check`, {});
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.message || "Failed"); }
      return res.json();
    },
    onSuccess: (data) => {
      setLiveCheckResult(data);
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
    onError: (e: Error) => {
      toast({ title: "Live Check Failed", description: e.message, variant: "destructive" });
    },
  });

  const order = orders?.find((o: any) => o.orderId === params?.id || o.id.toString() === params?.id);

  if (!orders) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-[#ffdc66]" /></div>;
  }

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-4">
        <div className="gui-panel p-8 text-center space-y-4 max-w-sm w-full">
          <p className="font-display text-xl font-bold text-[#232931]">Order not found</p>
          <button onClick={() => setLocation("/orders")} className="gui-btn gui-btn-orange h-10 px-5 text-sm">← Back to Orders</button>
        </div>
      </div>
    );
  }

  const paid = (order.status === "fulfilled" || order.status === "delivering" || order.status === "replaced") ? order.total : 0;
  const expected = order.total;

  const allItems = order.items || [];
  const grouped: { key: string; productName: string; variantName: string; qty: number; unitPrice: number; itemType: string; cardContent?: string }[] = [];
  const seen: Record<string, number> = {};
  for (const item of allItems) {
    const isCard = item.itemType === "card";
    const isAchItem = item.itemType === "ach";
    const key = isCard ? `card-${item.cardId ?? item.id}` : isAchItem ? `ach-${item.id}` : String(item.variantId || item.id);
    if (seen[key] === undefined) {
      seen[key] = grouped.length;
      grouped.push({
        key,
        productName: isCard
          ? (item.card?.maskedCard ? `Card ${item.card.maskedCard}` : "Card")
          : isAchItem
          ? "ACH Account"
          : (item.productName || "Product"),
        variantName: isCard
          ? (item.card?.country ?? "—")
          : isAchItem
          ? "Bank Account"
          : (item.variant?.name || item.variantName || "—"),
        qty: item.quantity ?? 1,
        unitPrice: item.price,
        itemType: item.itemType ?? "product",
        cardContent: isCard && item.card
          ? [item.card.cardNumber, item.card.expiry, item.card.cvv, item.card.country, item.card.extras].filter(Boolean).join("|")
          : undefined,
      });
    } else {
      grouped[seen[key]].qty += item.quantity ?? 1;
    }
  }

  const deliveryMap = parseDeliveryMap(order.deliveryContent);
  const isFulfilled = order.status === "fulfilled" || order.status === "delivering" || order.status === "replaced";

  const getStockForKey = (item: typeof grouped[0]): string | null => {
    if (!isFulfilled) return null;
    if (item.itemType === "card") return item.cardContent || null;
    if (item.itemType === "ach") return order.deliveryContent || null;
    if (deliveryMap) return deliveryMap[item.key] || null;
    return order.deliveryContent || null;
  };

  const toggleStock = (key: string) => {
    setStockVisible(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = (key: string, content: string) => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(prev => ({ ...prev, [key]: true }));
      setTimeout(() => setCopied(prev => ({ ...prev, [key]: false })), 2000);
      toast({ title: "Copied to clipboard" });
    });
  };

  return (
    <div className="min-h-screen flex flex-col pb-20">
      <div className="max-w-lg w-full mx-auto px-4 pt-6 flex flex-col flex-1 space-y-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocation("/orders")}
            className="gui-btn gui-btn-yellow h-9 px-3 text-xs gap-1.5"
            data-testid="btn-back"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
          <h1 className="gui-canvas-title text-2xl">Order Details</h1>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl border-[3px] border-[#232931] bg-[#2f3742] p-1.5 shadow-[0_3px_0_#232931]">
          {(["info", "products"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`gui-btn h-10 text-sm capitalize ${
                activeTab === tab ? "gui-btn-orange" : "gui-btn-yellow"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === "info" && (
          <div className="gui-panel p-5 space-y-4">
            <InfoRow
              label="ID"
              value={
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono break-all text-sm font-bold text-[#232931]">{order.orderId}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy("order-id", order.orderId)}
                    aria-label="Copy order ID"
                    title="Copy order ID"
                    className="gui-btn gui-btn-yellow h-8 px-2.5 text-xs gap-1.5"
                  >
                    {copied["order-id"] ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#15803d]" />
                        <span className="text-[#15803d] font-bold">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              }
            />
            <InfoRow label="Creation date" value={formatDateTime(order.createdAt)} />
            <InfoRow label="Reason" value="cart" />
            <InfoRow label="Expected amount" value={`$${(expected / 100).toFixed(2)}`} />
            <InfoRow label="Paid amount" value={`$${(paid / 100).toFixed(2)}`} />
            <InfoRow label="Status" value={
              <span className={`font-extrabold capitalize ${statusColor(order.status)}`}>{statusLabel(order.status)}</span>
            } />
          </div>
        )}

        {activeTab === "products" && (
          <div className="space-y-4">
            {/* ACH / direct-delivery orders (no orderItems, deliveryContent is a plain string) */}
            {grouped.length === 0 && order.deliveryContent && isFulfilled && (() => {
              const key = "direct";
              const isOpen = !!stockVisible[key];
              const wasCopied = !!copied[key];
              const isAch = (order.orderId ?? "").startsWith("ACH-");
              const isCard = (order.orderId ?? "").startsWith("CARD-");
              const label = isAch ? "ACH Account" : isCard ? "Card" : "Item";
              return (
                <div className="gui-panel p-5 space-y-4">
                  <InfoRow label="Type" value={<span className="font-extrabold text-sm text-[#232931]">{label}</span>} />
                  <InfoRow label="Price" value={`$${(order.total / 100).toFixed(2)}`} />
                  <div className="space-y-2 pt-1">
                    <button
                      onClick={() => toggleStock(key)}
                      className="gui-btn gui-btn-blue w-full h-11 text-sm gap-2"
                    >
                      {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      {isOpen ? `Hide ${label}` : `View ${label}`}
                    </button>
                    {isOpen && (
                      <div className="gui-panel-cream p-4 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b-2 border-dashed border-[#cbd5e1]">
                          <span className="text-xs font-extrabold text-[#232931] uppercase tracking-wider">Digital Product Code</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(key, order.deliveryContent || "")}
                            className="gui-btn gui-btn-yellow h-8 px-2.5 text-xs gap-1.5"
                            aria-label="Copy digital product code"
                            title="Copy code"
                          >
                            {wasCopied ? <Check className="h-3.5 w-3.5 text-[#15803d]" /> : <Copy className="h-3.5 w-3.5" />}
                            {wasCopied ? <span className="text-[#15803d] font-bold">Copied!</span> : <span>Copy code</span>}
                          </button>
                        </div>
                        <div className="bg-white p-3 rounded-lg border-2 border-[#232931]">
                          <p className="text-xs font-mono font-bold text-[#232931] whitespace-pre-wrap leading-relaxed break-all select-all">
                            {order.deliveryContent}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Standard orders with orderItems */}
            {grouped.length === 0 && !order.deliveryContent && (
              <div className="gui-panel p-6 text-center text-sm font-bold text-[#617389]">No products found</div>
            )}
            {grouped.map((item) => {
              const stockContent = getStockForKey(item);
              const isOpen = !!stockVisible[item.key];
              const wasCopied = !!copied[item.key];

              return (
                <div key={item.key} className="gui-panel p-5 space-y-4">
                  <InfoRow label="Product" value={<span className="font-extrabold text-sm text-[#232931]">{item.productName}</span>} />
                  <InfoRow label="Option" value={item.variantName} />
                  <InfoRow label="Quantity" value={String(item.qty)} />
                  <InfoRow label="Unit price" value={`$${(item.unitPrice / 100).toFixed(2)}`} />
                  <InfoRow label="Total" value={<span className="font-black text-sm text-[#f05d30]">${((item.unitPrice * item.qty) / 100).toFixed(2)}</span>} />

                  {stockContent ? (
                    <div className="space-y-2 pt-1">
                      <button
                        onClick={() => toggleStock(item.key)}
                        className="gui-btn gui-btn-blue w-full h-11 text-sm gap-2"
                      >
                        {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        {isOpen
                          ? `Hide ${item.itemType === "card" ? "Card" : item.itemType === "ach" ? "Account" : "Stock"}`
                          : `View ${item.itemType === "card" ? "Card" : item.itemType === "ach" ? "Account" : "Stock"}`}
                      </button>

                      {isOpen && (
                        <div className="gui-panel-cream p-4 space-y-3">
                          <div className="flex items-center justify-between pb-2 border-b-2 border-dashed border-[#cbd5e1]">
                            <span className="text-xs font-extrabold text-[#232931] uppercase tracking-wider">Digital Product Code(s)</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(item.key, stockContent)}
                              className="gui-btn gui-btn-yellow h-8 px-2.5 text-xs gap-1.5"
                            >
                              {wasCopied ? <Check className="h-3.5 w-3.5 text-[#15803d]" /> : <Copy className="h-3.5 w-3.5" />}
                              {wasCopied ? <span className="text-[#15803d] font-bold">Copied all!</span> : <span>Copy all codes</span>}
                            </button>
                          </div>
                          {stockContent.split(/\n\n+/).filter(Boolean).map((chunk, ci, arr) => {
                            const chunkKey = `${item.key}-${ci}`;
                            const chunkCopied = !!copied[chunkKey];
                            return (
                              <div key={ci} className="space-y-2">
                                <div className="flex items-start justify-between gap-3 bg-white p-3 rounded-lg border-2 border-[#232931]">
                                  <p className="text-xs font-mono font-bold text-[#232931] whitespace-pre-wrap leading-relaxed break-all flex-1 select-all">
                                    {chunk.trim()}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(chunkKey, chunk.trim())}
                                    className="gui-btn gui-btn-yellow shrink-0 h-8 px-2.5 text-xs gap-1"
                                    title="Copy digital code"
                                    aria-label="Copy digital code"
                                  >
                                    {chunkCopied ? <Check className="h-3.5 w-3.5 text-[#15803d]" /> : <Copy className="h-3.5 w-3.5" />}
                                    {chunkCopied ? <span>Copied</span> : <span>Copy</span>}
                                  </button>
                                </div>
                                {ci < arr.length - 1 && (
                                  <div className="my-2 border-t-2 border-dashed border-[#cbd5e1]" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="gui-panel-cream w-full h-11 text-[#617389] font-bold text-sm flex items-center justify-center">
                      {isFulfilled ? "No stock data" : "Pending Order"}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string | ReactNode }) {
  return (
    <div className="border-t-2 border-dashed border-[#cbd5e1] pt-3 first:border-t-0 first:pt-0">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#617389] mb-1">{label}</p>
      {typeof value === "string" ? <p className="text-sm font-bold text-[#232931]">{value}</p> : value}
    </div>
  );
}
