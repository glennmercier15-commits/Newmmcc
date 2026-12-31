import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, CircleHelp, Crown, Loader2, Medal, RefreshCw, Trophy, X } from "lucide-react";

type MemberStatus = {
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

type LeaderboardEntry = {
  rank: number;
  userId: number;
  username: string;
  monthDeposits: number;
  isVip: boolean;
  isCurrentUser: boolean;
};

const money = (cents: number) =>
  `$${(Math.max(0, cents || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateTime = (value: string | null) => {
  if (!value) return "Resets at midnight UTC";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : `Resets ${date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC`;
};

export default function RanksPage() {
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const { data, isLoading, isError, refetch, isFetching } = useQuery<MemberStatus>({
    queryKey: ["/api/user/rank"],
  });
  const leaderboard = useQuery<{ entries: LeaderboardEntry[] }>({
    queryKey: ["/api/leaderboard"],
    enabled: showLeaderboard,
  });
  useEffect(() => {
    if (!showLeaderboard) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowLeaderboard(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showLeaderboard]);
  const month = data?.paidDepositsMonth ?? 0;
  const week = data?.paidDepositsWeek ?? 0;
  const progress = Math.min(100, Math.round((month / 50000) * 100));

  return (
    <main className="mx-auto w-full max-w-[620px] px-4 pb-16 pt-5 sm:px-6 sm:pt-8">
      <header className="mb-6">
        <p className="text-xs font-extrabold uppercase tracking-widest text-[#ffdc66] drop-shadow-[0_1px_0_#232931]">Account benefits</p>
        <h1 className="gui-canvas-title mt-1 text-3xl sm:text-4xl">VIP</h1>
        <p className="gui-canvas-subtitle mt-1.5 max-w-lg text-[15px] leading-relaxed">
          VIP status, free daily CC, and privileges (UTC)
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className={`inline-flex items-center gap-1.5 rounded-full border-[2.5px] border-[#232931] px-3.5 py-1 text-sm font-extrabold shadow-[0_2px_0_#232931] ${data?.isVip ? "bg-gradient-to-b from-[#ffdc66] to-[#f7be2b] text-[#232931]" : "bg-white text-[#232931]"}`}>
            <Crown className="h-4 w-4 text-[#f05d30]" />
            {isLoading ? "Checking status" : data?.isVip ? "VIP" : "Not VIP"}
          </span>
          <span className="text-xs font-bold text-white/85">UTC calendar month</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            data-testid="leaderboard-open-button"
            onClick={() => setShowLeaderboard(true)}
            className="gui-btn gui-btn-orange h-11 px-4 text-sm gap-2"
          >
            <Trophy className="h-[18px] w-[18px]" aria-hidden="true" />
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="gui-btn gui-btn-blue h-11 px-4 text-sm gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`h-[18px] w-[18px] ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="space-y-4" aria-label="Loading VIP status">
          <div className="gui-panel h-[210px] animate-pulse" />
          <div className="gui-panel h-32 animate-pulse" />
          <div className="gui-panel h-32 animate-pulse" />
        </div>
      ) : isError || !data ? (
        <section role="alert" className="gui-alert gui-alert-error p-5 space-y-3">
          <h2 className="font-display text-xl font-bold">VIP status unavailable</h2>
          <p className="text-sm font-semibold leading-relaxed">We couldn’t load your deposit progress. Try refreshing.</p>
          <button type="button" onClick={() => void refetch()} className="gui-btn gui-btn-orange h-10 px-4 text-sm">
            Try again
          </button>
        </section>
      ) : (
        <>
          <section className="gui-panel-gold p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="gui-badge-coin gui-badge-coin-orange h-11 w-11">
                <Crown className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl font-bold text-[#232931]">VIP progress this month</h2>
            </div>
            <p className="mt-3 text-sm font-bold text-[#232931]">{money(month)} <span className="text-[#232931]/55">/</span> $500.00 PAID deposits (UTC month)</p>
            <div className="gui-progress-track mt-5" role="progressbar" aria-label="VIP deposit progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
              <div className="gui-progress-fill" style={{ width: `${Math.max(progress, 4)}%` }} />
            </div>
            <p className="mt-3 text-sm font-bold text-[#232931]">
              {data.isVip ? "VIP unlocked for this month." : `Need ${money(Math.max(0, 50000 - month))} more PAID deposits for auto VIP.`}
            </p>
            <p className="mt-1.5 text-xs font-semibold text-[#232931]/75">
              Free CC (normal pool): {money(month)} / $100.00 ({Math.min(100, Math.round(month / 100))}%)
            </p>
          </section>

          <section aria-label="Deposit and Free CC account statistics" className="mt-4 grid gap-3 sm:grid-cols-2">
            <article className="gui-panel p-5">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#617389]">Paid deposits (month)</p>
              <p className="mt-2 font-display text-3xl font-bold tracking-tight text-[#232931]">{money(month)}</p>
              <p className="mt-3 text-xs font-semibold text-[#617389]">VIP auto at $500.00 · Free CC (normal) at $100.00</p>
            </article>
            <article className="gui-panel p-5">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#617389]">Paid deposits (week)</p>
              <p className="mt-2 font-display text-3xl font-bold tracking-tight text-[#232931]">{money(week)}</p>
              <p className="mt-3 text-xs font-semibold text-[#617389]">Week resets Monday 00:00 UTC</p>
            </article>
            <article className="gui-panel p-5">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#617389]">Daily free CC allowance</p>
              <p className="mt-2 font-display text-3xl font-bold tracking-tight text-[#f05d30]">{data.dailyAllowance}</p>
              <p className="mt-3 text-xs font-semibold text-[#617389]">Claimed {data.claimedToday} · Remaining {data.remainingToday}</p>
            </article>
            <article className="gui-panel p-5">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#617389]">Today’s pool left</p>
              <p className="mt-2 font-display text-3xl font-bold tracking-tight text-[#2ca6ea]">{data.poolLeft ?? "—"}</p>
              <p className="mt-3 text-xs font-semibold text-[#617389]">{dateTime(data.poolResetAt)}</p>
            </article>
          </section>

          <section className="gui-alert gui-alert-info mt-4 p-4">
            <div className="flex gap-3">
              <CircleHelp className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-extrabold">How your benefits work</p>
                <p className="mt-1 text-sm font-semibold leading-relaxed">
                  $100 in paid deposits during this UTC month unlocks one Free CC claim per day. At $500, VIP unlocks two claims per day.
                </p>
              </div>
            </div>
            {data.isVip && <p className="mt-3 flex items-center gap-2 text-sm font-extrabold text-[#15803d]"><Check className="h-4 w-4" /> VIP benefits are active</p>}
          </section>
        </>
      )}

      {showLeaderboard && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#232931]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Top depositors leaderboard"
          data-testid="leaderboard-modal"
          onClick={() => setShowLeaderboard(false)}
        >
          <div
            className="gui-panel flex max-h-[85vh] w-full max-w-[520px] flex-col overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-[3px] border-[#232931] bg-gradient-to-b from-[#ffdc66] to-[#f7be2b] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="gui-badge-coin gui-badge-coin-orange h-9 w-9">
                  <Trophy className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#232931]">Top depositors</h2>
                  <p className="text-xs font-bold text-[#232931]/75">Paid deposits · this UTC month</p>
                </div>
              </div>
              <button
                type="button"
                data-testid="leaderboard-close-button"
                onClick={() => setShowLeaderboard(false)}
                aria-label="Close leaderboard"
                className="gui-circle-btn gui-btn-orange h-9 w-9"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto px-3.5 py-3.5" data-testid="leaderboard-list">
              {leaderboard.isLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm font-bold text-[#617389]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#2ca6ea]" /> Loading leaderboard…
                </div>
              ) : leaderboard.isError ? (
                <div role="alert" className="gui-alert gui-alert-error px-4 py-8 text-center">
                  <p className="text-sm font-bold">Leaderboard is temporarily unavailable.</p>
                  <button type="button" onClick={() => void leaderboard.refetch()} className="gui-btn gui-btn-orange mt-4 h-9 px-4 text-sm">
                    Try again
                  </button>
                </div>
              ) : !leaderboard.data || leaderboard.data.entries.length === 0 ? (
                <div className="px-3 py-12 text-center text-sm font-bold text-[#617389]">
                  No deposits recorded yet this month. Be the first on the board.
                </div>
              ) : (
                <ul className="space-y-2">
                  {leaderboard.data.entries.map((entry) => (
                    <li
                      key={entry.userId}
                      data-testid={`leaderboard-row-${entry.rank}`}
                      className={`flex items-center gap-3 rounded-xl border-2 border-[#232931] px-3.5 py-3 shadow-[0_2px_0_#232931] ${
                        entry.isCurrentUser ? "bg-[#e0f2fe]" : "bg-[#fffdf5]"
                      }`}
                    >
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#232931] text-sm font-black shadow-[0_2px_0_#232931] ${
                          entry.rank === 1
                            ? "bg-gradient-to-b from-[#ffdc66] to-[#f7be2b] text-[#232931]"
                            : entry.rank === 2
                            ? "bg-[#e2e8f0] text-[#232931]"
                            : entry.rank === 3
                            ? "bg-gradient-to-b from-[#ff7e52] to-[#f05d30] text-white"
                            : "bg-[#2ca6ea] text-white"
                        }`}
                      >
                        {entry.rank <= 3 ? <Medal className="h-4 w-4" aria-hidden="true" /> : entry.rank}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[#232931]">
                          {entry.username}
                          {entry.isCurrentUser && <span className="ml-2 text-xs font-black text-[#0369a1]">You</span>}
                        </p>
                        {entry.isVip && (
                          <p className="flex items-center gap-1 text-xs font-bold text-[#b45309]">
                            <Crown className="h-3 w-3" aria-hidden="true" /> VIP
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-sm font-black tabular-nums text-[#f05d30]">{money(entry.monthDeposits)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
