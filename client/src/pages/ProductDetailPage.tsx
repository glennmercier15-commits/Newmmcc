import { useProducts } from "@/hooks/use-products";
import { useRoute, useLocation } from "wouter";
import { Loader2, Minus, Plus, X } from "lucide-react";
import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  calculateShopRewardPoints,
  applyEarnedPointsToBalance,
  useGameTokens,
} from "@/components/GameRewardsBar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function ProductDetailPage() {
  const [, params] = useRoute("/product/:name");
  const [, setLocation] = useLocation();
  const name = decodeURIComponent(params?.name || "");
  const { data: products } = useProducts();
  const product = products?.find((p: any) => p.name === name);
  const isLoading = !products;
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const { toast } = useToast();

  const selectedVariant = product?.variants.find((v: any) => v.id.toString() === selectedVariantId);
  const minQty = selectedVariant?.minQuantity || 1;
  const maxQty = selectedVariant?.stockCount ?? 999;
  const totalAmount = selectedVariant ? selectedVariant.price * quantity : 0;

  const { data: rankData } = useQuery<any>({ queryKey: ["/api/user/rank"] });
  const rankDiscountPct = rankData?.discountPct ?? 0;
  const discountedAmount = rankDiscountPct > 0 && totalAmount > 0
    ? Math.round(totalAmount * (1 - rankDiscountPct / 100))
    : totalAmount;
  const { tokens: currentPoints } = useGameTokens(0);
  const earnedPoints = selectedVariant
    ? calculateShopRewardPoints(quantity, discountedAmount)
    : 0;

  useEffect(() => {
    if (selectedVariant) setQuantity(Math.min(Math.max(minQty, 1), maxQty));
  }, [selectedVariantId, minQty, maxQty]);

  if (isLoading) return <div className="flex h-screen items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!product) return <div className="p-8 text-center text-muted-foreground text-sm">Product not found</div>;

  const purchaseMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVariant) throw new Error("Select an option first");
      if (quantity < minQty) throw new Error(`Minimum order is ${minQty}`);
      const body: any = {
        items: [{ variantId: selectedVariant.id, quantity }],
        cardIds: [],
      };
      const res = await apiRequest("POST", "/api/orders", body);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Purchase failed");
      }
      return res.json();
    },
    onSuccess: (data: any) => {
      const { totalTokens, addedTokens } = applyEarnedPointsToBalance({
        tokens: data?.tokens,
        earnedTokens: data?.earnedTokens ?? earnedPoints,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({
        title: "Purchase complete",
        description:
          addedTokens > 0
            ? `Delivered to your orders · +${addedTokens.toLocaleString()} Reward Points added (Balance: ${totalTokens.toLocaleString()} pts)`
            : "Delivered to your orders",
      });
      setLocation("/orders");
    },
    onError: (e: Error) => {
      toast({ title: "Purchase failed", description: e.message, variant: "destructive" });
    },
  });

  return (
    <div className="flex items-start justify-center p-4 pt-8">
      <div className="gui-panel w-full max-w-sm overflow-hidden">
        {/* Header */}
        <div className="gui-panel-gold flex items-center justify-between gap-3 rounded-none border-x-0 border-t-0 border-b-[2.5px] border-[#232931] px-4 py-3.5 shadow-none">
          <span className="font-display text-base font-bold leading-snug text-[#232931]">{product.name}</span>
          <button
            onClick={() => setLocation("/")}
            aria-label="Close product"
            className="gui-circle-btn h-8 w-8 shrink-0 bg-white text-[#232931]"
            data-testid="button-close-product"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 bg-white p-4">
          {/* Description */}
          {product.description ? (
            <div className="gui-panel-cream space-y-1 p-3 shadow-none">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#54400a]">Description</p>
              <p className="whitespace-pre-wrap text-xs font-medium leading-relaxed text-[#232931]">{product.description}</p>
            </div>
          ) : null}

          {/* Variant select */}
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#4a5664]">Available options</p>
            <Select onValueChange={setSelectedVariantId} value={selectedVariantId || undefined}>
              <SelectTrigger className="gui-input h-10 w-full text-xs font-bold" data-testid="select-variant">
                <SelectValue placeholder="Select an option" />
              </SelectTrigger>
              <SelectContent>
                {product.variants.map((v: any) => {
                  const outOfStock = v.stockCount === 0;
                  return (
                    <SelectItem
                      key={v.id}
                      value={v.id.toString()}
                      disabled={outOfStock}
                      className="cursor-pointer text-xs"
                    >
                      <span className={`font-bold ${outOfStock ? "text-muted-foreground" : "text-foreground"}`}>
                        {v.comparePrice && v.comparePrice > v.price && (
                          <span className="mr-1 font-normal text-muted-foreground line-through">${(v.comparePrice / 100).toFixed(2)}</span>
                        )}
                        ${(v.price / 100).toFixed(2)} — {v.name}
                        {outOfStock && <span className="ml-2 font-normal text-red-500">(out of stock)</span>}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {/* Quantity */}
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#4a5664]">Quantity</p>
            <div className="flex h-11 w-full items-center overflow-hidden rounded-xl border-[2.5px] border-[#232931] bg-[#fffdf7]">
              <button
                onClick={() => setQuantity(prev => Math.max(minQty, prev - 1))}
                disabled={quantity <= minQty}
                className="h-full border-r-[2px] border-[#232931] bg-[#ffdc66] px-3.5 text-[#232931] transition-colors hover:bg-[#f7be2b] disabled:cursor-not-allowed disabled:opacity-40"
                data-testid="button-qty-decrease"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="flex-1 text-center font-mono text-sm font-bold text-[#232931]">{quantity}</span>
              <button
                onClick={() => setQuantity(prev => Math.min(maxQty, prev + 1))}
                disabled={quantity >= maxQty}
                className="h-full border-l-[2px] border-[#232931] bg-[#ffdc66] px-3.5 text-[#232931] transition-colors hover:bg-[#f7be2b] disabled:cursor-not-allowed disabled:opacity-40"
                data-testid="button-qty-increase"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Total amount */}
          <div className="gui-panel-cream space-y-1 p-3 shadow-none">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#54400a]">Total amount</p>
            <div className="flex items-baseline gap-2">
              <p className="font-display text-xl font-bold text-[#c8431b]">
                {discountedAmount > 0 ? `$${(discountedAmount / 100).toFixed(2)}` : "—"}
              </p>
              {rankDiscountPct > 0 && discountedAmount < totalAmount && (
                <span className="text-xs font-semibold text-[#64748b] line-through">${(totalAmount / 100).toFixed(2)}</span>
              )}
              {rankDiscountPct > 0 && discountedAmount < totalAmount && (
                <span className="gui-counter-blue px-1.5 text-[10px]">{rankDiscountPct}% off</span>
              )}
            </div>
            {earnedPoints > 0 && (
              <p className="text-xs font-bold text-[#8a6500]" data-testid="text-product-points-earned">
                Earn +{earnedPoints.toLocaleString()} Reward Points (Balance: {(currentPoints + earnedPoints).toLocaleString()} pts)
              </p>
            )}
          </div>

          {/* Purchase button */}
          <button
            onClick={() => purchaseMutation.mutate()}
            disabled={!selectedVariantId || purchaseMutation.isPending}
            className="gui-btn gui-btn-orange h-11 w-full text-sm disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="button-purchase"
          >
            {purchaseMutation.isPending
              ? <Loader2 className="h-4 w-4 animate-spin" />
              : `Purchase${discountedAmount > 0 ? ` $${(discountedAmount / 100).toFixed(2)}` : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}
