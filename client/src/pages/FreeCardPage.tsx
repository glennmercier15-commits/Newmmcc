import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { AlertCircle, ArrowLeft, Check, Clock3, Gift, Loader2, RefreshCw, Wallet } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

type FreeCardStatus = {
  paidDepositsMonth: number;
  paidDepositsWeek: number;
  isVip: boolean;
  eligible: boolean;
  dailyAllowance: number;
  claimedToday: number;
  remainingToday: number;
  poolLeft: number | null;
  poolResetAt: string | null;
};

type ClaimHistoryItem = {
  id: string | number;
  description: string;
  createdAt: string;
  orderId: string | number;
};

const money = (cents: number) => `$${(Math.max(0, cents || 0) / 100).toFixed(2)}`;
const displayDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
};

export default function FreeCardPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [quantity, setQuantity] = useState(1);
  const {
    data: status,
    isLoading,
    isError,
    refetch: refreshStatus,
    isFetching: isRefreshing,
  } = useQuery<FreeCardStatus>({ queryKey: ["/api/user/free-card/status"] });
  const {
    data: history,
    isLoading: historyLoading,
    isError: historyError,
    refetch: refreshHistory,
  } = useQuery<ClaimHistoryItem[]>({ queryKey: ["/api/user/free-card/history"] });

  const claim = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/user/free-card/claim", { quantity });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not claim free CC.");
      return payload as { orderId: string | number; quantity: number };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/free-card/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/free-card/history"] });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cards"] });
      toast({
        title: "Free CC claimed",
        description: `${result.quantity} ${result.quantity === 1 ? "card is" : "cards are"} ready in your orders.`,
      });
    },
    onError: (error: Error) => toast({
      title: "Claim unavailable",
      description: error.message,
      variant: "destructive",
    }),
  });

  const maxQuantity = Math.max(0, Math.min(status?.remainingToday ?? 0, status?.poolLeft ?? 0));
  const canClaim = Boolean(status?.eligible && status.remainingToday > 0 && (status.poolLeft ?? 0) > 0);
  const progress = Math.min(100, Math.round(((status?.paidDepositsMonth ?? 0) / 10000) * 100));
  const refresh = () => {
    void refreshStatus();
    void refreshHistory();
  };

  return (
    <main className="mx-auto w-full max-w-[620px] px-4 pb-16 pt-5 sm:px-6 sm:pt-8">
      <header className="mb-6">
        <button
          type="button"
          onClick={() => setLocation("/profile")}
          aria-label="Back to profile"
          className="gui-btn gui-btn-yellow mb-5 h-9 px-3 text-xs gap-1.5"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Profile
        </button>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#ffdc66] drop-shadow-[0_1px_0_#232931]">Member benefit</p>
            <h1 className="gui-canvas-title mt-1 text-3xl sm:text-4xl">Free CC</h1>
            <p className="gui-canvas-subtitle mt-1.5 max-w-md text-[15px] leading-relaxed">
              First come, first served from the shared card pool.
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={isRefreshing}
            aria-label="Refresh Free CC status and claim history"
            className="gui-circle-btn gui-btn-blue mt-1 h-11 w-11 shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`h-[18px] w-[18px] ${isRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="space-y-4" aria-label="Loading Free CC status">
          <div className="gui-panel h-[150px] animate-pulse" />
          <div className="gui-panel h-[150px] animate-pulse" />
          <div className="gui-panel h-[260px] animate-pulse" />
        </div>
      ) : isError || !status ? (
        <section role="alert" className="gui-alert gui-alert-error p-5 space-y-3">
          <h2 className="font-display text-xl font-bold">Free CC status unavailable</h2>
          <p className="text-sm font-semibold leading-relaxed">We couldn’t check your eligibility or today’s inventory.</p>
          <button type="button" onClick={refresh} className="gui-btn gui-btn-orange h-10 px-4 text-sm">
            Try again
          </button>
        </section>
      ) : (
        <>
          <section aria-label="Your Free CC account statistics" className="grid gap-3">
            <article className="gui-panel-gold p-5 sm:p-6">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#232931]/75">Paid deposits (month)</p>
              <p className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#232931]">{money(status.paidDepositsMonth)}</p>
              <div className="gui-progress-track mt-4" role="progressbar" aria-label="Progress toward normal Free CC eligibility" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <div className="gui-progress-fill" style={{ width: `${Math.max(progress, 4)}%` }} />
              </div>
              <p className="mt-3 text-xs font-bold text-[#232931]/80">VIP auto at $500.00 · Free CC (normal) at $100.00</p>
            </article>
            <div className="grid grid-cols-2 gap-3">
              <article className="gui-panel p-4 sm:p-5">
                <p className="text-xs font-extrabold uppercase tracking-wide leading-snug text-[#617389]">Daily allowance</p>
                <p className="mt-2 font-display text-3xl font-bold text-[#f05d30]">{status.dailyAllowance}</p>
                <p className="mt-2 text-xs font-semibold text-[#617389]">Claimed {status.claimedToday} · Left {status.remainingToday}</p>
              </article>
              <article className="gui-panel p-4 sm:p-5">
                <p className="text-xs font-extrabold uppercase tracking-wide leading-snug text-[#617389]">Today’s pool left</p>
                <p className="mt-2 font-display text-3xl font-bold text-[#2ca6ea]">{status.poolLeft ?? "—"}</p>
                <p className="mt-2 text-xs font-semibold text-[#617389]">Shared inventory</p>
              </article>
            </div>
            <p className="flex items-center gap-2 px-1 text-xs font-bold text-white/85">
              <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {status.poolResetAt
                ? `Daily claims reset ${displayDate(status.poolResetAt)} UTC`
                : "Daily claims reset at 00:00 UTC"}
            </p>
          </section>

          {!status.eligible && (
            <section className="gui-alert gui-alert-warning mt-5 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-xl font-bold">Free CC locked</h2>
                  <p className="mt-1.5 text-sm font-semibold leading-relaxed">
                    Deposit at least $100.00 this calendar month (PAID) to unlock the normal free CC pool, or $500.00 for VIP.
                  </p>
                  <button
                    type="button"
                    onClick={() => setLocation("/deposit")}
                    className="gui-btn gui-btn-orange mt-4 h-11 px-5 text-sm gap-2"
                  >
                    <Wallet className="h-[18px] w-[18px]" aria-hidden="true" />
                    Deposit now
                  </button>
                </div>
              </div>
            </section>
          )}

          <section className="gui-panel mt-5 overflow-hidden">
            <div className="flex items-center gap-3 border-b-[3px] border-[#232931] bg-gradient-to-b from-[#ffdc66] to-[#f7be2b] px-5 py-4">
              <span className="gui-badge-coin gui-badge-coin-orange h-10 w-10">
                <Gift className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-[#232931]">Claim free CC</h2>
                <p className="text-xs font-bold text-[#232931]/75">First come, first served from today’s pool.</p>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {!status.eligible ? (
                <div className="gui-alert gui-alert-info flex gap-3 p-4 text-sm font-semibold leading-relaxed" role="note">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <p>Need $100+ in PAID deposits this calendar month for normal free CC. VIP unlocks at $500.</p>
                </div>
              ) : status.poolLeft === 0 ? (
                <div className="gui-alert gui-alert-info flex gap-3 p-4 text-sm font-semibold leading-relaxed" role="status">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <p>The shared pool is empty right now. Check back after inventory is replenished.</p>
                </div>
              ) : status.remainingToday === 0 ? (
                <div className="gui-alert gui-alert-info flex gap-3 p-4 text-sm font-semibold leading-relaxed" role="status">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <p>You’ve used today’s Free CC allowance. Your next allowance starts at 00:00 UTC.</p>
                </div>
              ) : (
                <>
                  {!status.isVip && (
                    <div className="gui-alert gui-alert-info mb-4 flex gap-3 p-4 text-sm font-semibold leading-relaxed" role="note">
                      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                      <p>VIP ($500+ PAID deposits this month) unlocks two daily claims. Your normal Free CC access is active.</p>
                    </div>
                  )}
                  <label htmlFor="free-card-quantity" className="block text-xs font-extrabold uppercase tracking-wide text-[#232931]">Quantity</label>
                  <input
                    id="free-card-quantity"
                    type="number"
                    min={1}
                    max={maxQuantity}
                    step={1}
                    inputMode="numeric"
                    value={Math.min(quantity, maxQuantity)}
                    onChange={(event) => {
                      const next = Number.parseInt(event.target.value, 10);
                      setQuantity(Number.isFinite(next) ? Math.max(1, Math.min(maxQuantity, next)) : 1);
                    }}
                    className="gui-input mt-2 h-11 w-44 px-4 text-sm font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => claim.mutate()}
                    disabled={!canClaim || claim.isPending || quantity < 1 || quantity > maxQuantity}
                    className="gui-btn gui-btn-orange mt-4 h-12 w-full text-base gap-2 disabled:opacity-50"
                  >
                    {claim.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Gift className="h-5 w-5" aria-hidden="true" />}
                    {claim.isPending ? "Claiming…" : "Claim free CC"}
                  </button>
                </>
              )}
            </div>
          </section>

          <section className="gui-panel mt-5 p-5 sm:p-6" aria-labelledby="claim-history-title">
            <h2 id="claim-history-title" className="font-display text-xl font-bold text-[#232931]">Claim history</h2>
            <p className="mt-0.5 text-xs font-bold text-[#617389]">Your free CC claims</p>
            {historyLoading ? (
              <div className="mt-5 space-y-3" aria-label="Loading claim history">
                <div className="h-14 animate-pulse rounded-xl bg-[#e2e8f0]" />
                <div className="h-14 animate-pulse rounded-xl bg-[#e2e8f0]" />
              </div>
            ) : historyError ? (
              <div role="alert" className="gui-alert gui-alert-error mt-5 p-4">
                <p className="text-sm font-bold">Could not load claim history.</p>
                <button type="button" onClick={() => void refreshHistory()} className="gui-btn gui-btn-yellow mt-3 h-8 px-3 text-xs">Try again</button>
              </div>
            ) : !history?.length ? (
              <div className="grid min-h-[110px] place-items-center text-center text-sm font-bold text-[#617389]">No claims yet</div>
            ) : (
              <ul className="mt-4 divide-y-2 divide-dashed divide-[#cbd5e1]">
                {history.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#232931]">{item.description}</p>
                      <p className="mt-0.5 text-xs font-semibold text-[#617389]">{displayDate(item.createdAt)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLocation(`/order/${item.orderId}`)}
                      className="gui-btn gui-btn-blue shrink-0 h-9 px-3 text-xs gap-1.5"
                      aria-label={`View order ${item.orderId}`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Order
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
