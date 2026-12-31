import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import {
  Ticket,
  Gift,
  Check,
  Copy,
  Sparkles,
  ExternalLink,
  Lock,
  CheckCircle2,
  Coins,
  CreditCard,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import {
  REWARD_TIERS,
  TOKEN_PACKAGES,
  useGameTokens,
  applyEarnedPointsToBalance,
  calculateTokenPurchasePoints,
  type GameRewardTicket,
} from "@/components/GameRewardsBar";

export default function GameRewardsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { tokens, setTokens, purchasedCardsCount, tickets, isLoading } = useGameTokens(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [claimingTier, setClaimingTier] = useState<number | null>(null);
  const [customDollars, setCustomDollars] = useState<string>("10");

  const walletDollars = user ? (user.balance / 100).toFixed(2) : "0.00";
  const customCalc = calculateTokenPurchasePoints({
    amountDollars: parseFloat(customDollars),
  });

  const buyTokensMutation = useMutation({
    mutationFn: async (payload: { packageId?: string; amountDollars?: number }) => {
      const expected = calculateTokenPurchasePoints(payload);
      const res = await apiRequest("POST", "/api/games/buy-tokens", {
        ...payload,
        currentTokens: tokens,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message || "Unable to purchase tokens.");
      }
      return {
        ...(body as {
          tokens: number;
          tokensAdded: number;
          earnedTokens?: number;
          costCents: number;
          newBalance: number;
        }),
        expectedAdded: expected.tokensToAdd,
      };
    },
    onSuccess: (result) => {
      const { totalTokens, addedTokens } = applyEarnedPointsToBalance({
        tokens: result.tokens,
        tokensAdded: result.tokensAdded ?? result.earnedTokens ?? result.expectedAdded,
        newWalletBalance: result.newBalance,
      });
      toast({
        title: `🪙 +${addedTokens.toLocaleString()} Reward Points Added!`,
        description: `Your new point balance is ${totalTokens.toLocaleString()} Points.`,
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Token Purchase Failed",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
  });

  const claimMutation = useMutation({
    mutationFn: async (tier: number) => {
      setClaimingTier(tier);
      const res = await apiRequest("POST", "/api/games/redeem-ticket", { tier });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.message || "Unable to claim reward.");
      }
      return payload as {
        tokens: number;
        ticket: GameRewardTicket;
        orderId: string;
      };
    },
    onSuccess: (result) => {
      setTokens(result.tokens);
      queryClient.invalidateQueries({ queryKey: ["/api/games/state"] });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      toast({
        title: `🎉 Claimed ${result.ticket.cardsCount} ${
          result.ticket.cardsCount === 1 ? "Card" : "Cards"
        } Reward!`,
        description: `Ticket ${result.ticket.ticketCode} redeemed and added to your Orders (#${result.orderId}).`,
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Unable to claim reward",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
    onSettled: () => {
      setClaimingTier(null);
    },
  });

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    toast({ title: "Card details copied to clipboard!" });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCustomBuy = () => {
    const val = parseFloat(customDollars);
    if (!Number.isFinite(val) || val < 1) {
      toast({
        title: "Enter at least $1.00",
        description: "Minimum custom token purchase is $1.00 (200 points).",
        variant: "destructive",
      });
      return;
    }
    buyTokensMutation.mutate({ amountDollars: val });
  };

  return (
    <div
      className="min-h-[calc(100vh-54px)] flex flex-col items-center p-4 sm:p-8 gap-6"
      style={{
        background: "radial-gradient(circle at center, #1a472a 0%, #0a1f12 100%)",
        color: "#f1f5f9",
      }}
    >
      {/* Top Game & Rewards Switcher */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 bg-slate-900/90 border border-yellow-600/30 rounded-full p-1.5 shadow-lg">
        <Link
          href="/games/hi-or-low"
          className="px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-300 hover:text-white transition-colors"
          data-testid="link-game-hilow"
        >
          Hi or Low
        </Link>
        <Link
          href="/games/blackjack"
          className="px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-300 hover:text-white transition-colors"
          data-testid="link-game-blackjack"
        >
          Blackjack
        </Link>
        <Link
          href="/games/texas-holdem"
          className="px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-300 hover:text-white transition-colors"
          data-testid="link-game-holdem"
        >
          Texas Hold&apos;em
        </Link>
        <Link
          href="/games/rewards"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500 text-slate-950 shadow-xs"
          data-testid="link-game-rewards"
        >
          <Ticket className="h-3.5 w-3.5" />
          <span>🎟️ Ticket Rewards ({tokens.toLocaleString()} pts)</span>
        </Link>
      </div>

      {/* Main Rewards Container */}
      <div className="w-full max-w-5xl rounded-2xl border border-yellow-500/35 bg-slate-950/90 backdrop-blur-md p-6 sm:p-8 shadow-[0_0_50px_rgba(0,0,0,0.75)] space-y-8">
        {/* Header & Point Balance */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-yellow-400">
              <Sparkles className="h-4 w-4" />
              🎯 Games · 3-Tier Ticket Rewards
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Collect Reward Points &amp; Claim Free Cards
            </h1>
            <p className="text-sm text-slate-300 max-w-xl">
              Collect reward points by{" "}
              <Link href="/cards" className="text-sky-400 font-semibold underline hover:text-sky-300">
                purchasing from the Cards section
              </Link>{" "}
              (<span className="text-yellow-400 font-semibold">+1,000 pts per card</span>) or by{" "}
              <span className="text-yellow-400 font-semibold">buying tokens</span> below. Once your point total meets a tier&apos;s threshold, the{" "}
              <span className="text-emerald-400 font-semibold">Claim Reward</span> button becomes enabled.
            </p>
          </div>

          <div className="shrink-0 bg-black/60 border border-yellow-500/40 rounded-2xl px-6 py-4 text-left md:text-right shadow-inner">
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-400">
              Your Current Point Total
            </span>
            <span
              className="text-2xl sm:text-3xl font-extrabold text-yellow-400 tabular-nums"
              data-testid="text-rewards-page-points"
            >
              💰 {isLoading ? "..." : `${tokens.toLocaleString()} Points`}
            </span>
            {purchasedCardsCount > 0 && (
              <span className="block text-[11px] text-emerald-400 font-semibold mt-0.5">
                {purchasedCardsCount} card{purchasedCardsCount === 1 ? "" : "s"} purchased from Cards section
              </span>
            )}
          </div>
        </div>

        {/* How to Collect Reward Points: 1) Purchase Cards OR 2) Buy Tokens */}
        <div
          id="buy-tokens"
          className="grid grid-cols-1 lg:grid-cols-3 gap-4 rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-950/25 to-slate-900/90 p-5"
          data-testid="section-collect-points"
        >
          {/* Option 1: Purchase from Cards Section */}
          <div className="rounded-xl border border-sky-500/35 bg-sky-950/25 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-400">
                <CreditCard className="h-4 w-4" />
                Method 1 · Cards Section
              </div>
              <h2 className="text-lg font-extrabold text-white">
                Purchase from Buy Cards
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Every card you purchase in the{" "}
                <span className="text-white font-semibold">Cards section</span> automatically awards{" "}
                <span className="text-yellow-400 font-bold">+1,000 Reward Points</span> (or 100 pts per $1 spent) directly to your game token balance.
              </p>
            </div>
            <Link
              href="/cards"
              className="w-full py-3 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xs uppercase tracking-wider text-center transition-colors flex items-center justify-center gap-2 shadow-md"
              data-testid="btn-go-buy-cards"
            >
              <CreditCard className="h-4 w-4" />
              <span>Go to Buy Cards (+1,000 Pts / Card)</span>
            </Link>
          </div>

          {/* Option 2: Buy Tokens Directly */}
          <div className="lg:col-span-2 rounded-xl border border-yellow-500/30 bg-black/40 p-4 flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-yellow-400">
                  <Coins className="h-4 w-4" />
                  Method 2 · Buy Tokens Directly
                </div>
                <h2 className="text-lg font-extrabold text-white">
                  Buy Game Tokens / Reward Points
                </h2>
              </div>
              <div className="text-xs text-slate-300 bg-slate-900/90 border border-white/10 rounded-lg px-3 py-1.5">
                Wallet Balance: <span className="text-white font-bold">${walletDollars}</span> ·{" "}
                <Link href="/deposit" className="text-yellow-400 underline hover:text-yellow-300">
                  Deposit
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {TOKEN_PACKAGES.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  disabled={buyTokensMutation.isPending}
                  onClick={() => buyTokensMutation.mutate({ packageId: pkg.id })}
                  className="rounded-xl border border-yellow-500/30 bg-slate-900/90 hover:bg-slate-800 hover:border-yellow-400 p-3 text-left flex flex-col justify-between gap-2 transition-all group disabled:opacity-50"
                  data-testid={`btn-rewards-buy-package-${pkg.id}`}
                >
                  <div>
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 mb-1">
                      {pkg.badge}
                    </span>
                    <div className="text-base font-extrabold text-white group-hover:text-yellow-300">
                      🪙 +{pkg.tokens.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      New Total: {(tokens + pkg.tokens).toLocaleString()} pts
                    </div>
                  </div>
                  <div className="w-full py-1.5 rounded-lg bg-yellow-500 group-hover:bg-yellow-400 text-slate-950 font-extrabold text-xs text-center">
                    {pkg.priceLabel}
                  </div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="space-y-0.5">
                <span className="block text-xs text-slate-300 font-semibold">
                  Or Buy Custom Token Amount ($1.00 = 200 Points):
                </span>
                {customCalc.tokensToAdd > 0 && (
                  <span
                    className="block text-[11px] text-emerald-400 font-bold"
                    data-testid="text-rewards-custom-points-preview"
                  >
                    +{customCalc.tokensToAdd.toLocaleString()} Points · New Balance:{" "}
                    {(tokens + customCalc.tokensToAdd).toLocaleString()} Points
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-yellow-400 font-bold text-xs">
                    $
                  </span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={customDollars}
                    onChange={(e) => setCustomDollars(e.target.value)}
                    className="w-24 bg-black/60 border border-yellow-500/40 rounded-lg py-1.5 pl-6 pr-2 text-xs font-bold text-white"
                    data-testid="input-rewards-custom-dollars"
                  />
                </div>
                <button
                  type="button"
                  disabled={buyTokensMutation.isPending}
                  onClick={handleCustomBuy}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs disabled:opacity-50"
                  data-testid="btn-rewards-buy-custom"
                >
                  Buy{" "}
                  {customCalc.tokensToAdd > 0
                    ? `+${customCalc.tokensToAdd.toLocaleString()} Points`
                    : "Tokens"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Reward Tiers Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {REWARD_TIERS.map((tier) => {
            const isEligible = tokens >= tier.pointsCost;
            const progressPct = Math.min(
              100,
              Math.floor((tokens / tier.pointsCost) * 100),
            );
            const pointsNeeded = Math.max(0, tier.pointsCost - tokens);
            const isThisTierClaiming =
              claimMutation.isPending && claimingTier === tier.tier;

            return (
              <div
                key={tier.tier}
                className={`rounded-2xl border bg-gradient-to-b p-5 flex flex-col justify-between gap-5 transition-all ${tier.accent} ${
                  isEligible
                    ? "ring-2 ring-emerald-400/50 shadow-[0_0_25px_rgba(16,185,129,0.2)]"
                    : "opacity-95"
                }`}
                data-testid={`reward-tier-card-${tier.tier}`}
              >
                <div className="space-y-3.5">
                  {/* Tier Header */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
                      <Ticket className="h-4 w-4" />
                      {tier.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                        isEligible
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : "bg-black/50 text-slate-300 border border-white/10"
                      }`}
                      data-testid={`status-tier-${tier.tier}`}
                    >
                      {isEligible ? (
                        <>
                          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                          <span>Unlocked</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3 text-slate-400" />
                          <span>{progressPct}%</span>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Reward Value & Required Threshold */}
                  <div className="bg-black/35 rounded-xl p-4 border border-white/10 space-y-1">
                    <div className="text-xs uppercase font-bold tracking-wider text-slate-400">
                      Eligible Reward
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-3xl font-extrabold text-white">
                        🎁 {tier.rewardLabel}
                      </span>
                      <span className="text-sm font-extrabold text-yellow-400 tabular-nums">
                        {tier.pointsCost.toLocaleString()} Points
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-300">Progress</span>
                      <span className="text-white tabular-nums">
                        {Math.min(tokens, tier.pointsCost).toLocaleString()} /{" "}
                        {tier.pointsCost.toLocaleString()} pts
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-black/60 overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-yellow-500 to-emerald-400 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-300 pt-0.5">
                      {isEligible
                        ? `Threshold met! You have enough points to claim ${tier.rewardLabel}.`
                        : `Need ${pointsNeeded.toLocaleString()} more points (buy cards or buy tokens above).`}
                    </p>
                  </div>
                </div>

                {/* Conditional Claim Reward Button */}
                <button
                  type="button"
                  disabled={!isEligible || claimMutation.isPending}
                  aria-disabled={!isEligible || claimMutation.isPending}
                  onClick={() => {
                    if (isEligible && !claimMutation.isPending) {
                      claimMutation.mutate(tier.tier);
                    }
                  }}
                  className={`w-full py-3 px-4 rounded-xl font-extrabold text-sm uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 ${
                    isEligible
                      ? `${tier.btnClass} cursor-pointer hover:scale-[1.02] active:scale-[0.98] ${!claimMutation.isPending ? "animate-pulse ring-2 ring-yellow-400/50" : ""}`
                      : "bg-slate-800/90 text-slate-500 border border-slate-700 opacity-50 cursor-not-allowed"
                  }`}
                  data-testid={`btn-claim-reward-${tier.tier}`}
                >
                  {isThisTierClaiming ? (
                    <span>Claiming Reward...</span>
                  ) : (
                    <>
                      <Gift className="h-4 w-4" />
                      <span>Claim Reward</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Claimed Tickets History */}
        <div className="border-t border-white/10 pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Gift className="h-4 w-4 text-yellow-400" />
              Your Claimed Reward Tickets ({tickets.length})
            </h2>
            <Link
              href="/orders"
              className="text-xs font-semibold text-yellow-400 hover:text-yellow-300"
            >
              View All Orders →
            </Link>
          </div>

          {tickets.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-black/30 p-6 text-center text-sm text-slate-400">
              You haven&apos;t claimed any reward tickets yet. Collect 6,000, 12,000, or 28,000 points by purchasing from the{" "}
              <Link href="/cards" className="text-sky-400 underline">
                Cards section
              </Link>{" "}
              or buying tokens above, then click{" "}
              <span className="text-white font-semibold">Claim Reward</span>!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {tickets.map((tk) => {
                const isCopied = copiedId === tk.ticketCode;
                return (
                  <div
                    key={tk.id}
                    className="rounded-xl border border-white/10 bg-black/50 p-4 space-y-2.5 text-left"
                    data-testid={`claimed-ticket-${tk.id}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-yellow-400">
                        {tk.ticketCode}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                        Tier {tk.tier} · {tk.cardsCount}{" "}
                        {tk.cardsCount === 1 ? "Card" : "Cards"} (
                        {tk.pointsCost.toLocaleString()} pts)
                      </span>
                    </div>
                    <pre className="text-xs font-mono text-white/90 bg-slate-900/90 border border-white/5 rounded-lg p-2.5 overflow-x-auto whitespace-pre-wrap break-all">
                      {tk.deliveryContent}
                    </pre>
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(tk.ticketCode, tk.deliveryContent)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400 hover:text-yellow-300"
                        data-testid={`btn-copy-ticket-${tk.id}`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            <span className="text-emerald-400">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy Cards</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLocation(`/order/${tk.orderId}`)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white"
                      >
                        <span>Order #{tk.orderId}</span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
