import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Ticket,
  Gift,
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ExternalLink,
  Coins,
  CreditCard,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

export interface GameRewardTicket {
  id: number;
  ticketCode: string;
  tier: number;
  pointsCost: number;
  cardsCount: number;
  orderId: string;
  deliveryContent: string;
  createdAt: string;
}

export interface GameStateResponse {
  tokens: number;
  purchasedCardsCount?: number;
  tickets: GameRewardTicket[];
}

export const REWARD_TIERS = [
  {
    tier: 1,
    name: "Tier 1 Ticket",
    pointsCost: 6000,
    cardsCount: 1,
    rewardLabel: "1 Card",
    accent: "from-amber-700/40 to-amber-900/30 border-amber-500/40 text-amber-300",
    btnClass: "bg-amber-500 hover:bg-amber-400 text-slate-950",
  },
  {
    tier: 2,
    name: "Tier 2 Ticket",
    pointsCost: 12000,
    cardsCount: 3,
    rewardLabel: "3 Cards",
    accent: "from-slate-600/40 to-slate-800/40 border-slate-300/40 text-slate-200",
    btnClass: "bg-slate-200 hover:bg-white text-slate-950",
  },
  {
    tier: 3,
    name: "Tier 3 Ticket",
    pointsCost: 28000,
    cardsCount: 5,
    rewardLabel: "5 Cards",
    accent: "from-yellow-500/30 to-amber-600/20 border-yellow-400/50 text-yellow-300",
    btnClass:
      "bg-gradient-to-r from-yellow-500 to-amber-400 hover:from-yellow-400 hover:to-amber-300 text-slate-950",
  },
] as const;

export const TOKEN_PACKAGES = [
  {
    id: "pkg_1000",
    tokens: 1000,
    priceCents: 500,
    priceLabel: "$5.00",
    badge: "Starter",
  },
  {
    id: "pkg_3500",
    tokens: 3500,
    priceCents: 1500,
    priceLabel: "$15.00",
    badge: "+500 Bonus",
  },
  {
    id: "pkg_6000",
    tokens: 6000,
    priceCents: 2500,
    priceLabel: "$25.00",
    badge: "Tier 1 Ready",
  },
  {
    id: "pkg_12000",
    tokens: 12000,
    priceCents: 4500,
    priceLabel: "$45.00",
    badge: "Tier 2 Ready",
  },
  {
    id: "pkg_28000",
    tokens: 28000,
    priceCents: 9500,
    priceLabel: "$95.00",
    badge: "Tier 3 Ready",
  },
] as const;

const STORAGE_KEY = "ar_shared_game_tokens_v2";
const TOKENS_UPDATED_EVENT = "ar-game-tokens-updated";

/**
 * Calculates reward points earned for a shop checkout transaction.
 * Mirrors server/game-tokens.ts: minimum 1,000 points per item or 100 points per $1.00 spent.
 */
export function calculateShopRewardPoints(itemsCount: number, totalCents: number): number {
  const safeItems = Math.max(1, Math.floor(Number(itemsCount) || 1));
  const safeCents = Math.max(0, Math.floor(Number(totalCents) || 0));
  const byItems = safeItems * 1000;
  const byPrice = Math.round((safeCents / 100) * 100);
  return Math.max(byItems, byPrice);
}

/**
 * Calculates tokens/points and cost in cents for a token purchase transaction.
 */
export function calculateTokenPurchasePoints(input: {
  packageId?: string;
  amountDollars?: number;
}): { tokensToAdd: number; costCents: number; label: string } {
  if (input.packageId) {
    const pkg = TOKEN_PACKAGES.find((p) => p.id === input.packageId);
    if (pkg) {
      return {
        tokensToAdd: pkg.tokens,
        costCents: pkg.priceCents,
        label: `${pkg.tokens.toLocaleString()} Tokens (${pkg.priceLabel})`,
      };
    }
  }
  const dollars = Number(input.amountDollars ?? 0);
  if (Number.isFinite(dollars) && dollars >= 1) {
    const costCents = Math.round(dollars * 100);
    const tokensToAdd = Math.max(200, Math.round(dollars * 200));
    return {
      tokensToAdd,
      costCents,
      label: `${tokensToAdd.toLocaleString()} Tokens ($${(costCents / 100).toFixed(2)})`,
    };
  }
  return { tokensToAdd: 0, costCents: 0, label: "" };
}

/**
 * Immediately calculates and adds earned points to the user's total points balance
 * across localStorage, React Query cache, and all mounted useGameTokens hooks.
 */
export function applyEarnedPointsToBalance(input: {
  tokens?: number;
  earnedTokens?: number;
  tokensAdded?: number;
  cardsAdded?: number;
  newWalletBalance?: number;
}): { totalTokens: number; addedTokens: number } {
  const cachedState = queryClient.getQueryData<GameStateResponse>(["/api/games/state"]);
  let currentTokens = typeof cachedState?.tokens === "number" ? cachedState.tokens : 0;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      const parsed = parseInt(saved, 10);
      if (Number.isFinite(parsed) && parsed > currentTokens) {
        currentTokens = parsed;
      }
    }
  } catch {}

  const rawAdded =
    typeof input.earnedTokens === "number"
      ? input.earnedTokens
      : typeof input.tokensAdded === "number"
        ? input.tokensAdded
        : 0;
  const addedTokens = Math.max(0, Math.floor(rawAdded));
  const calculatedTotal = currentTokens + addedTokens;

  const totalTokens =
    typeof input.tokens === "number" && Number.isFinite(input.tokens)
      ? Math.max(Math.floor(input.tokens), calculatedTotal)
      : calculatedTotal;

  try {
    localStorage.setItem(STORAGE_KEY, String(totalTokens));
  } catch {}

  queryClient.setQueryData<GameStateResponse>(["/api/games/state"], (old) => ({
    tokens: totalTokens,
    purchasedCardsCount: Math.max(0, (old?.purchasedCardsCount ?? 0) + (input.cardsAdded ?? 0)),
    tickets: old?.tickets ?? [],
  }));

  if (typeof input.newWalletBalance === "number" && Number.isFinite(input.newWalletBalance)) {
    queryClient.setQueryData(["/api/user"], (oldUser: any) =>
      oldUser ? { ...oldUser, balance: input.newWalletBalance } : oldUser,
    );
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(TOKENS_UPDATED_EVENT, {
        detail: { tokens: totalTokens, added: addedTokens },
      }),
    );
  }

  queryClient.invalidateQueries({ queryKey: ["/api/games/state"] });
  queryClient.invalidateQueries({ queryKey: ["/api/user"] });

  return { totalTokens, addedTokens };
}

export function useGameTokens(defaultTokens = 0) {
  const { data, isLoading } = useQuery<GameStateResponse>({
    queryKey: ["/api/games/state"],
    staleTime: 10000,
  });

  const [tokens, setLocalTokens] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (Number.isFinite(parsed) && parsed >= 0) return parsed;
      }
    } catch {}
    return defaultTokens;
  });

  useEffect(() => {
    if (data && typeof data.tokens === "number") {
      setLocalTokens(data.tokens);
      try {
        localStorage.setItem(STORAGE_KEY, String(data.tokens));
      } catch {}
    }
  }, [data?.tokens]);

  useEffect(() => {
    const onTokensUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ tokens?: number }>).detail;
      if (detail && typeof detail.tokens === "number" && Number.isFinite(detail.tokens)) {
        setLocalTokens(detail.tokens);
      }
    };
    window.addEventListener(TOKENS_UPDATED_EVENT, onTokensUpdated);
    return () => window.removeEventListener(TOKENS_UPDATED_EVENT, onTokensUpdated);
  }, []);

  const syncToServer = useCallback((nextVal: number) => {
    try {
      localStorage.setItem(STORAGE_KEY, String(nextVal));
    } catch {}
    queryClient.setQueryData<GameStateResponse>(["/api/games/state"], (old) => ({
      tokens: nextVal,
      purchasedCardsCount: old?.purchasedCardsCount ?? 0,
      tickets: old?.tickets ?? [],
    }));
    fetch("/api/games/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ tokens: nextVal }),
    }).catch(() => {});
  }, []);

  const setTokens = useCallback(
    (updater: number | ((prev: number) => number)) => {
      setLocalTokens((prev) => {
        const nextVal = Math.max(
          0,
          Math.floor(typeof updater === "function" ? updater(prev) : updater),
        );
        syncToServer(nextVal);
        return nextVal;
      });
    },
    [syncToServer],
  );

  return {
    tokens,
    setTokens,
    purchasedCardsCount: data?.purchasedCardsCount ?? 0,
    tickets: data?.tickets ?? [],
    isLoading,
  };
}

interface GameRewardsBarProps {
  activeGame: "hi-or-low" | "blackjack" | "texas-holdem" | "rewards";
  tokens: number;
  onTokensUpdate?: (newTokens: number) => void;
  defaultExpanded?: boolean;
}

export function GameRewardsBar({
  activeGame,
  tokens,
  onTokensUpdate,
  defaultExpanded = true,
}: GameRewardsBarProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [expanded, setExpanded] = useState<boolean>(defaultExpanded);
  const [showBuyTokens, setShowBuyTokens] = useState<boolean>(false);
  const [customDollars, setCustomDollars] = useState<string>("10");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data } = useQuery<GameStateResponse>({
    queryKey: ["/api/games/state"],
    staleTime: 10000,
  });

  const tickets = data?.tickets ?? [];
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
      if (onTokensUpdate) onTokensUpdate(totalTokens);
      toast({
        title: `🪙 +${addedTokens.toLocaleString()} Tokens Purchased!`,
        description: `Your new game point balance is ${totalTokens.toLocaleString()} pts.`,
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

  const redeemMutation = useMutation({
    mutationFn: async (tier: number) => {
      const res = await apiRequest("POST", "/api/games/redeem-ticket", { tier });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.message || "Unable to redeem ticket.");
      }
      return payload as { tokens: number; ticket: GameRewardTicket; orderId: string };
    },
    onSuccess: (result) => {
      try {
        localStorage.setItem(STORAGE_KEY, String(result.tokens));
      } catch {}
      if (onTokensUpdate) onTokensUpdate(result.tokens);
      queryClient.setQueryData<GameStateResponse>(["/api/games/state"], (old) => ({
        tokens: result.tokens,
        purchasedCardsCount: old?.purchasedCardsCount ?? 0,
        tickets: [result.ticket, ...(old?.tickets ?? [])],
      }));
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(TOKENS_UPDATED_EVENT, {
            detail: { tokens: result.tokens, added: 0 },
          }),
        );
      }
      queryClient.invalidateQueries({ queryKey: ["/api/games/state"] });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      toast({
        title: `🎟️ ${result.ticket.cardsCount} ${
          result.ticket.cardsCount === 1 ? "Card" : "Cards"
        } Reward Claimed!`,
        description: `Ticket ${result.ticket.ticketCode} cashed in! Added to your Orders (${result.orderId}).`,
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Cannot claim reward",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
  });

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    toast({ title: "Copied to clipboard!" });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCustomBuy = () => {
    const val = parseFloat(customDollars);
    if (!Number.isFinite(val) || val < 1) {
      toast({
        title: "Enter at least $1.00",
        description: "Minimum custom token purchase is $1.00 (200 tokens).",
        variant: "destructive",
      });
      return;
    }
    buyTokensMutation.mutate({ amountDollars: val });
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center gap-3 z-20">
      {/* Top Game & Rewards Navigation Bar */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 bg-slate-900/90 border border-yellow-600/30 rounded-full p-1.5 shadow-lg">
        <Link
          href="/games/hi-or-low"
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
            activeGame === "hi-or-low"
              ? "bg-yellow-500 text-slate-950 shadow-xs"
              : "text-slate-300 hover:text-white"
          }`}
          data-testid="link-game-hilow"
        >
          Hi or Low
        </Link>
        <Link
          href="/games/blackjack"
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
            activeGame === "blackjack"
              ? "bg-yellow-500 text-slate-950 shadow-xs"
              : "text-slate-300 hover:text-white"
          }`}
          data-testid="link-game-blackjack"
        >
          Blackjack
        </Link>
        <Link
          href="/games/texas-holdem"
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
            activeGame === "texas-holdem"
              ? "bg-yellow-500 text-slate-950 shadow-xs"
              : "text-slate-300 hover:text-white"
          }`}
          data-testid="link-game-holdem"
        >
          Texas Hold&apos;em
        </Link>
        <Link
          href="/games/rewards"
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
            activeGame === "rewards"
              ? "bg-yellow-500 text-slate-950 shadow-xs"
              : "text-slate-300 hover:text-white"
          }`}
          data-testid="link-game-rewards-page"
        >
          <Gift className="h-3.5 w-3.5" />
          <span>Rewards Page</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            setExpanded(true);
            setShowBuyTokens((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
          data-testid="btn-open-buy-tokens"
        >
          <Coins className="h-3.5 w-3.5" />
          <span>Buy Tokens</span>
        </button>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
            expanded
              ? "bg-emerald-500 text-slate-950 shadow-xs"
              : "bg-yellow-500/15 text-yellow-300 border border-yellow-500/30 hover:bg-yellow-500/25"
          }`}
          data-testid="btn-toggle-reward-tickets"
        >
          <Ticket className="h-3.5 w-3.5" />
          <span>🎟️ Ticket Rewards ({tokens.toLocaleString()} pts)</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* 3-Tier Ticket Rewards Cash-In Drawer */}
      {expanded && (
        <div
          className="w-full rounded-2xl border border-yellow-500/35 bg-slate-950/95 backdrop-blur-md p-4 sm:p-6 shadow-[0_0_40px_rgba(0,0,0,0.75)] space-y-5"
          data-testid="panel-game-reward-tiers"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-yellow-400">
                <Sparkles className="h-3.5 w-3.5" />
                Game Token &amp; Reward Points Center
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                Collect Points via Card Purchases or Buy Tokens
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Earn <span className="text-yellow-400 font-bold">+1,000 points</span> per card purchased in the{" "}
                <Link href="/cards" className="text-sky-400 underline hover:text-sky-300">
                  Cards Section
                </Link>{" "}
                or <span className="text-yellow-400 font-bold">Buy Tokens</span> directly below to play games and unlock reward tiers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowBuyTokens((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-3.5 py-2.5 transition-colors shadow-sm"
                data-testid="btn-toggle-buy-tokens-panel"
              >
                <Coins className="h-4 w-4" />
                <span>{showBuyTokens ? "Hide Buy Tokens" : "🪙 Buy Tokens"}</span>
              </button>
              <Link
                href="/cards"
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs px-3.5 py-2.5 transition-colors shadow-sm"
                data-testid="link-buy-cards-for-points"
              >
                <CreditCard className="h-4 w-4" />
                <span>Buy Cards (+1,000 pts)</span>
              </Link>
              <div className="bg-black/60 border border-yellow-500/30 rounded-xl px-4 py-2 text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Your Game Points
                </span>
                <span
                  className="text-lg font-extrabold text-yellow-400 tabular-nums"
                  data-testid="text-rewards-token-balance"
                >
                  💰 {tokens.toLocaleString()} pts
                </span>
              </div>
            </div>
          </div>

          {/* Expandable Buy Tokens Section */}
          {showBuyTokens && (
            <div
              className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 space-y-3.5"
              data-testid="panel-buy-tokens"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-amber-300 flex items-center gap-1.5">
                    <Coins className="h-4 w-4" />
                    Buy Game Tokens / Reward Points
                  </h3>
                  <p className="text-xs text-slate-300">
                    Purchase tokens instantly using your account balance (Wallet:{" "}
                    <span className="text-white font-bold">${walletDollars}</span>) or{" "}
                    <Link href="/deposit" className="text-yellow-400 underline">
                      Deposit Funds
                    </Link>
                    .
                  </p>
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
                    data-testid={`btn-buy-package-${pkg.id}`}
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
                      Buy {pkg.priceLabel}
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <div className="space-y-0.5">
                  <span className="block text-xs text-slate-300 font-semibold">
                    Custom Amount ($1.00 = 200 Tokens):
                  </span>
                  {customCalc.tokensToAdd > 0 && (
                    <span
                      className="block text-[11px] text-emerald-400 font-bold"
                      data-testid="text-custom-tokens-preview"
                    >
                      +{customCalc.tokensToAdd.toLocaleString()} pts · New Balance:{" "}
                      {(tokens + customCalc.tokensToAdd).toLocaleString()} pts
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
                      data-testid="input-custom-token-dollars"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={buyTokensMutation.isPending}
                    onClick={handleCustomBuy}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs disabled:opacity-50"
                    data-testid="btn-buy-custom-tokens"
                  >
                    Buy{" "}
                    {customCalc.tokensToAdd > 0
                      ? `+${customCalc.tokensToAdd.toLocaleString()} Tokens`
                      : "Tokens"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3 Ticket Tiers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {REWARD_TIERS.map((t) => {
              const eligible = tokens >= t.pointsCost;
              const progressPct = Math.min(100, Math.floor((tokens / t.pointsCost) * 100));
              const needed = Math.max(0, t.pointsCost - tokens);

              return (
                <div
                  key={t.tier}
                  className={`rounded-xl border bg-gradient-to-b p-4 flex flex-col justify-between gap-3 ${t.accent}`}
                  data-testid={`card-reward-tier-${t.tier}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider">
                        <Ticket className="h-3.5 w-3.5" />
                        {t.name}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          eligible
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-black/40 text-slate-300 border border-white/10"
                        }`}
                      >
                        {eligible ? "Eligible" : `${progressPct}%`}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between pt-1">
                      <span className="text-2xl font-extrabold text-white">
                        🎁 {t.rewardLabel}
                      </span>
                      <span className="text-sm font-bold text-yellow-400 tabular-nums">
                        {t.pointsCost.toLocaleString()} pts
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-2 rounded-full bg-black/50 overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-yellow-500 to-emerald-400 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <p className="text-[11px] text-slate-300">
                      {eligible
                        ? `Ready to cash in ${t.pointsCost.toLocaleString()} points for ${t.rewardLabel}!`
                        : `Need ${needed.toLocaleString()} more points to unlock.`}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!eligible || redeemMutation.isPending}
                    aria-disabled={!eligible || redeemMutation.isPending}
                    onClick={() => {
                      if (tokens >= t.pointsCost && !redeemMutation.isPending) {
                        redeemMutation.mutate(t.tier);
                      }
                    }}
                    className={`w-full py-2.5 px-4 rounded-lg font-extrabold text-xs uppercase tracking-wider transition-all shadow-md ${
                      eligible
                        ? `${t.btnClass} cursor-pointer hover:scale-[1.02] active:scale-[0.98] ${!redeemMutation.isPending ? "animate-pulse ring-2 ring-yellow-400/50" : ""}`
                        : "bg-slate-800 text-slate-500 border border-slate-700 opacity-50 cursor-not-allowed"
                    }`}
                    data-testid={`btn-claim-reward-tier-${t.tier}`}
                  >
                    {redeemMutation.isPending ? "Claiming..." : "Claim Reward"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Claimed Tickets History */}
          {tickets.length > 0 && (
            <div className="border-t border-white/10 pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Gift className="h-3.5 w-3.5 text-yellow-400" />
                  Your Cashed-In Reward Tickets ({tickets.length})
                </h3>
                <Link
                  href="/orders"
                  className="text-xs font-semibold text-yellow-400 hover:text-yellow-300"
                >
                  View in All Orders →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {tickets.map((tk) => {
                  const isCopied = copiedId === tk.ticketCode;
                  return (
                    <div
                      key={tk.id}
                      className="rounded-xl border border-white/10 bg-black/50 p-3 space-y-2 text-left"
                      data-testid={`claimed-ticket-${tk.id}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-yellow-400">
                          {tk.ticketCode}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                          Tier {tk.tier} · {tk.cardsCount}{" "}
                          {tk.cardsCount === 1 ? "Card" : "Cards"}
                        </span>
                      </div>
                      <pre className="text-[11px] font-mono text-white/90 bg-slate-900/90 border border-white/5 rounded-lg p-2 overflow-x-auto whitespace-pre-wrap break-all">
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
