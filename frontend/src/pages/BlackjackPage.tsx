import { useState, useCallback, useEffect, useRef } from "react";
import { Link } from "wouter";
import { GameRewardsBar, useGameTokens } from "@/components/GameRewardsBar";

interface BlackjackCard {
  suit: "♥" | "♦" | "♠" | "♣";
  value: string;
  color: string;
}

type BlackjackGameState = "betting" | "playing" | "dealerTurn" | "gameOver";
type MessageType = "normal" | "win" | "lose" | "tie";

const SUITS: Array<"♥" | "♦" | "♠" | "♣"> = ["♥", "♦", "♠", "♣"];
const VALUES = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

function createShoe(): BlackjackCard[] {
  const newDeck: BlackjackCard[] = [];
  for (let i = 0; i < 4; i++) {
    for (const suit of SUITS) {
      for (const value of VALUES) {
        newDeck.push({
          suit,
          value,
          color: suit === "♥" || suit === "♦" ? "text-red-600" : "text-slate-900",
        });
      }
    }
  }
  for (let i = newDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
  }
  return newDeck;
}

function calculateScore(hand: BlackjackCard[]): number {
  let score = 0;
  let aces = 0;

  for (const card of hand) {
    if (card.value === "A") {
      score += 11;
      aces += 1;
    } else if (["J", "Q", "K"].includes(card.value)) {
      score += 10;
    } else {
      score += parseInt(card.value, 10);
    }
  }

  while (score > 21 && aces > 0) {
    score -= 10;
    aces -= 1;
  }

  return score;
}

function isBlackjack(hand: BlackjackCard[]): boolean {
  return hand.length === 2 && calculateScore(hand) === 21;
}

export default function BlackjackPage() {
  const { tokens: balance, setTokens: setBalance } = useGameTokens(0);
  const [betInput, setBetInput] = useState<string>("10");
  const [currentBet, setCurrentBet] = useState<number>(0);
  const [playerHand, setPlayerHand] = useState<BlackjackCard[]>([]);
  const [dealerHand, setDealerHand] = useState<BlackjackCard[]>([]);
  const [gameState, setGameState] = useState<BlackjackGameState>("betting");
  const [dealerHidden, setDealerHidden] = useState<boolean>(true);
  const [message, setMessage] = useState<{ text: string; type: MessageType }>({
    text: "Place your bet to start the game!",
    type: "normal",
  });
  const [payoutInfo, setPayoutInfo] = useState<{ text: string; className: string } | null>(null);

  const deckRef = useRef<BlackjackCard[]>(createShoe());
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    const id = "playfair-display-font";
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;1,700&display=swap";
      document.head.appendChild(link);
    }
    return () => clearTimers();
  }, [clearTimers]);

  const drawCard = useCallback((): BlackjackCard => {
    if (deckRef.current.length < 10) {
      deckRef.current = createShoe();
    }
    return deckRef.current.pop()!;
  }, []);

  const endGame = useCallback(
    (
      pHand: BlackjackCard[],
      dHand: BlackjackCard[],
      bet: number,
      playerHasBJ = false,
      dealerHasBJ = false,
      playerBusted = false,
    ) => {
      setDealerHidden(false);
      setGameState("gameOver");

      const pScore = calculateScore(pHand);
      const dScore = calculateScore(dHand);

      if (playerBusted) {
        setMessage({ text: "Bust! You lose.", type: "lose" });
        setPayoutInfo({
          text: `-${bet} Tokens`,
          className: "text-sm font-bold text-red-500 mt-1",
        });
      } else if (playerHasBJ && dealerHasBJ) {
        setMessage({ text: "Push! Both have Blackjack.", type: "tie" });
        setBalance((prev) => prev + bet);
        setPayoutInfo({
          text: "0 Tokens (Refunded)",
          className: "text-sm font-bold text-blue-300 mt-1",
        });
      } else if (playerHasBJ) {
        const profit = Math.floor(bet * 1.5);
        const totalReturn = bet + profit;
        setMessage({ text: "Blackjack! You win!", type: "win" });
        setBalance((prev) => prev + totalReturn);
        setPayoutInfo({
          text: `+${profit} Tokens (3:2 Blackjack!)`,
          className: "text-sm font-bold text-yellow-400 mt-1",
        });
      } else if (dealerHasBJ) {
        setMessage({ text: "Dealer has Blackjack! You lose.", type: "lose" });
        setPayoutInfo({
          text: `-${bet} Tokens`,
          className: "text-sm font-bold text-red-500 mt-1",
        });
      } else if (dScore > 21) {
        setMessage({ text: "Dealer busts! You win!", type: "win" });
        setBalance((prev) => prev + bet * 2);
        setPayoutInfo({
          text: `+${bet} Tokens`,
          className: "text-sm font-bold text-yellow-400 mt-1",
        });
      } else if (pScore > dScore) {
        setMessage({ text: "You win!", type: "win" });
        setBalance((prev) => prev + bet * 2);
        setPayoutInfo({
          text: `+${bet} Tokens`,
          className: "text-sm font-bold text-yellow-400 mt-1",
        });
      } else if (dScore > pScore) {
        setMessage({ text: "Dealer wins!", type: "lose" });
        setPayoutInfo({
          text: `-${bet} Tokens`,
          className: "text-sm font-bold text-red-500 mt-1",
        });
      } else {
        setMessage({ text: "Push! It's a tie.", type: "tie" });
        setBalance((prev) => prev + bet);
        setPayoutInfo({
          text: "0 Tokens (Refunded)",
          className: "text-sm font-bold text-blue-300 mt-1",
        });
      }
    },
    [],
  );

  const handleDeal = () => {
    clearTimers();
    const rawBet = parseInt(betInput, 10);
    if (Number.isNaN(rawBet) || rawBet <= 0) {
      setMessage({ text: "Please enter a valid bet.", type: "lose" });
      return;
    }
    if (rawBet > balance) {
      setMessage({ text: "Not enough tokens!", type: "lose" });
      setBetInput(String(balance));
      return;
    }

    const pHand = [drawCard(), drawCard()];
    const dHand = [drawCard(), drawCard()];

    setCurrentBet(rawBet);
    setBalance((prev) => prev - rawBet);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    setDealerHidden(true);
    setGameState("playing");
    setMessage({ text: "Good luck!", type: "normal" });
    setPayoutInfo(null);

    const pBJ = isBlackjack(pHand);
    const dBJ = isBlackjack(dHand);

    if (pBJ || dBJ) {
      const t = window.setTimeout(() => {
        endGame(pHand, dHand, rawBet, pBJ, dBJ, false);
      }, 800);
      timersRef.current.push(t);
    }
  };

  const handleHit = () => {
    if (gameState !== "playing") return;
    const nextHand = [...playerHand, drawCard()];
    setPlayerHand(nextHand);

    const score = calculateScore(nextHand);
    if (score > 21) {
      const t = window.setTimeout(() => {
        endGame(nextHand, dealerHand, currentBet, false, false, true);
      }, 500);
      timersRef.current.push(t);
    }
  };

  const runDealerTurn = useCallback(
    (currentDealerHand: BlackjackCard[], pHand: BlackjackCard[], bet: number) => {
      const dScore = calculateScore(currentDealerHand);
      if (dScore < 17) {
        const nextDealerHand = [...currentDealerHand, drawCard()];
        setDealerHand(nextDealerHand);
        const t = window.setTimeout(() => {
          runDealerTurn(nextDealerHand, pHand, bet);
        }, 800);
        timersRef.current.push(t);
      } else {
        endGame(pHand, currentDealerHand, bet, false, false, false);
      }
    },
    [drawCard, endGame],
  );

  const handleStand = () => {
    if (gameState !== "playing") return;
    setGameState("dealerTurn");
    setDealerHidden(false);

    const t = window.setTimeout(() => {
      runDealerTurn(dealerHand, playerHand, currentBet);
    }, 800);
    timersRef.current.push(t);
  };

  const handlePlayAgain = () => {
    clearTimers();
    setPlayerHand([]);
    setDealerHand([]);
    setDealerHidden(true);
    setGameState("betting");
    setPayoutInfo(null);
    setMessage({ text: "Place your bet for the next hand!", type: "normal" });
    const parsed = parseInt(betInput, 10);
    if (parsed > balance) {
      setBetInput(String(balance > 0 ? balance : 10));
    }
  };

  const handleBankruptRescue = () => {
    setBalance((prev) => prev + 50);
    setBetInput("10");
    setMessage({ text: "Bankrupt rescue! 50 tokens added.", type: "win" });
  };

  const messageClassName =
    message.type === "win"
      ? "text-lg font-semibold transition-colors duration-300 text-yellow-400 text-xl font-bold drop-shadow-md"
      : message.type === "lose"
        ? "text-lg font-semibold transition-colors duration-300 text-red-400 font-bold"
        : message.type === "tie"
          ? "text-lg font-semibold transition-colors duration-300 text-blue-300 font-bold"
          : "text-lg font-semibold transition-colors duration-300 text-slate-300";

  const playerScore = playerHand.length > 0 ? calculateScore(playerHand) : null;
  const dealerScoreText =
    dealerHand.length > 0
      ? dealerHidden
        ? `${calculateScore([dealerHand[0]])} + ?`
        : String(calculateScore(dealerHand))
      : null;

  return (
    <div
      className="min-h-[calc(100vh-54px)] flex flex-col items-center justify-center p-4 gap-4"
      style={{
        background: "radial-gradient(circle at center, #1a472a 0%, #0a1f12 100%)",
        color: "#f1f5f9",
      }}
    >
      <style>{`
        .casino-title {
          font-family: 'Playfair Display', serif;
          text-shadow: 0 2px 4px rgba(0,0,0,0.5);
        }
        .card-enter {
          animation: bjSlideIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
          opacity: 0;
          transform: translateY(-20px) scale(0.9);
        }
        @keyframes bjSlideIn {
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .playing-card {
          width: 5rem;
          height: 7.5rem;
          flex-shrink: 0;
        }
        @media (min-width: 640px) {
          .playing-card {
            width: 6rem;
            height: 9rem;
          }
        }
      `}</style>

      <GameRewardsBar
        activeGame="blackjack"
        tokens={balance}
        onTokensUpdate={setBalance}
        defaultExpanded={true}
      />

      <div className="max-w-2xl w-full bg-slate-900/90 backdrop-blur-md border border-yellow-600/30 rounded-2xl shadow-[0_0_50px_rgba(0,0,0,0.7)] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-b from-slate-800 to-slate-900 p-6 text-center border-b border-yellow-600/30 flex flex-col sm:flex-row justify-between items-center gap-4">
          <h1 className="casino-title text-3xl text-yellow-500 font-bold leading-tight">
            AnonymousRoad
            <br />
            <span className="text-xl text-yellow-400 italic font-normal tracking-wide">
              Blackjack
            </span>
          </h1>
          <div className="inline-flex items-center gap-2 bg-black/50 px-5 py-2.5 rounded-full border border-yellow-500/30 shadow-inner">
            <span className="text-yellow-500 font-bold text-lg">💰 Tokens:</span>
            <span
              id="balance-display"
              data-testid="text-blackjack-balance"
              className="text-white font-bold text-2xl tracking-wider"
            >
              {balance}
            </span>
          </div>
        </div>

        {/* Game Area */}
        <div className="p-6 sm:p-8 flex flex-col gap-6">
          {/* Dealer Area */}
          <div className="flex flex-col items-center min-h-[160px]">
            <div className="flex justify-between w-full max-w-sm mb-2 px-2">
              <span className="text-slate-400 font-semibold uppercase tracking-wider text-sm">
                Dealer
              </span>
              {dealerScoreText !== null && (
                <span
                  id="dealer-score"
                  data-testid="text-dealer-score"
                  className="text-yellow-500 font-bold bg-black/40 px-2 py-0.5 rounded"
                >
                  {dealerScoreText}
                </span>
              )}
            </div>
            <div id="dealer-cards" className="flex justify-center gap-2 flex-wrap">
              {dealerHand.length === 0 ? (
                <div className="playing-card border-2 border-dashed border-white/10 rounded-xl flex items-center justify-center text-white/20" />
              ) : (
                dealerHand.map((card, index) => {
                  const isHidden = dealerHidden && index === 1;
                  if (isHidden) {
                    return (
                      <div
                        key={`dealer-hidden-${index}`}
                        className="card-enter playing-card bg-slate-800 border-2 border-slate-600 rounded-xl shadow-[0_5px_15px_rgba(0,0,0,0.5)] flex items-center justify-center relative overflow-hidden"
                        style={{ animationDelay: `${index * 100}ms` }}
                        data-testid="dealer-card-hidden"
                      >
                        <div className="absolute inset-1 border border-slate-600/50 rounded-lg opacity-30 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(255,255,255,0.1)_10px,rgba(255,255,255,0.1)_20px)]" />
                        <div className="text-slate-500 opacity-50 font-serif text-2xl">AR</div>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={`dealer-${index}-${card.suit}-${card.value}`}
                      className="card-enter playing-card bg-white rounded-xl shadow-[0_5px_15px_rgba(0,0,0,0.4)] flex flex-col justify-between p-2 select-none"
                      style={{ animationDelay: `${index * 100}ms` }}
                      data-testid={`dealer-card-${index}`}
                    >
                      <div className={`${card.color} text-sm sm:text-lg font-bold leading-none`}>
                        {card.value}
                        <br />
                        <span className="text-xs sm:text-base">{card.suit}</span>
                      </div>
                      <div
                        className={`${card.color} text-3xl sm:text-5xl flex justify-center items-center h-full`}
                      >
                        {card.suit}
                      </div>
                      <div
                        className={`${card.color} text-sm sm:text-lg font-bold leading-none text-right rotate-180`}
                      >
                        {card.value}
                        <br />
                        <span className="text-xs sm:text-base">{card.suit}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Messages */}
          <div
            id="message-container"
            className="text-center h-14 flex flex-col items-center justify-center"
          >
            <p id="game-message" data-testid="text-blackjack-message" className={messageClassName}>
              {message.text}
            </p>
            {gameState === "gameOver" && payoutInfo && (
              <p
                id="payout-message"
                data-testid="text-payout-message"
                className={payoutInfo.className}
              >
                {payoutInfo.text}
              </p>
            )}
          </div>

          {/* Player Area */}
          <div className="flex flex-col items-center min-h-[160px]">
            <div className="flex justify-between w-full max-w-sm mb-2 px-2">
              <span className="text-slate-400 font-semibold uppercase tracking-wider text-sm">
                Player
              </span>
              {playerScore !== null && (
                <span
                  id="player-score"
                  data-testid="text-player-score"
                  className="text-emerald-400 font-bold bg-black/40 px-2 py-0.5 rounded"
                >
                  {playerScore}
                </span>
              )}
            </div>
            <div id="player-cards" className="flex justify-center gap-2 flex-wrap">
              {playerHand.length === 0 ? (
                <div className="playing-card border-2 border-dashed border-white/10 rounded-xl flex items-center justify-center text-white/20" />
              ) : (
                playerHand.map((card, index) => (
                  <div
                    key={`player-${index}-${card.suit}-${card.value}`}
                    className="card-enter playing-card bg-white rounded-xl shadow-[0_5px_15px_rgba(0,0,0,0.4)] flex flex-col justify-between p-2 select-none"
                    style={{ animationDelay: `${index * 100}ms` }}
                    data-testid={`player-card-${index}`}
                  >
                    <div className={`${card.color} text-sm sm:text-lg font-bold leading-none`}>
                      {card.value}
                      <br />
                      <span className="text-xs sm:text-base">{card.suit}</span>
                    </div>
                    <div
                      className={`${card.color} text-3xl sm:text-5xl flex justify-center items-center h-full`}
                    >
                      {card.suit}
                    </div>
                    <div
                      className={`${card.color} text-sm sm:text-lg font-bold leading-none text-right rotate-180`}
                    >
                      {card.value}
                      <br />
                      <span className="text-xs sm:text-base">{card.suit}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="mt-4 border-t border-white/10 pt-6">
            {/* Betting Phase */}
            {gameState === "betting" && (
              <div id="betting-controls" className="flex flex-col items-center gap-4">
                <div className="flex items-center gap-3">
                  <button
                    id="btn-bet-min"
                    type="button"
                    data-testid="btn-bet-min"
                    onClick={() => setBetInput("1")}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-sm font-semibold transition-colors"
                  >
                    Min
                  </button>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-yellow-500 font-bold">
                      $
                    </span>
                    <input
                      type="number"
                      id="bet-input"
                      data-testid="input-blackjack-bet"
                      value={betInput}
                      min={1}
                      onChange={(e) => setBetInput(e.target.value)}
                      className="w-32 bg-black/50 border border-yellow-600/50 rounded-lg py-2 pl-7 pr-3 text-xl font-bold text-white focus:outline-none focus:border-yellow-400 text-center transition-colors"
                    />
                  </div>
                  <button
                    id="btn-bet-max"
                    type="button"
                    data-testid="btn-bet-max"
                    onClick={() => setBetInput(String(balance > 0 ? balance : 1))}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-sm font-semibold transition-colors"
                  >
                    Max
                  </button>
                </div>
                <button
                  id="btn-deal"
                  type="button"
                  data-testid="btn-blackjack-deal"
                  disabled={balance <= 0}
                  onClick={handleDeal}
                  className={`w-full max-w-xs bg-gradient-to-r from-yellow-600 to-yellow-500 hover:from-yellow-500 hover:to-yellow-400 text-slate-900 font-bold py-3 px-8 rounded-lg shadow-[0_0_15px_rgba(234,179,8,0.3)] transition-all transform hover:scale-105 active:scale-95 text-lg uppercase tracking-wide ${
                    balance <= 0 ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  Deal Cards
                </button>
              </div>
            )}

            {/* Action Phase (Hit/Stand) */}
            {gameState === "playing" && (
              <div id="action-controls" className="flex justify-center gap-4">
                <button
                  id="btn-hit"
                  type="button"
                  data-testid="btn-blackjack-hit"
                  onClick={handleHit}
                  className="flex-1 max-w-[150px] bg-gradient-to-t from-emerald-700 to-emerald-500 hover:from-emerald-600 hover:to-emerald-400 text-white font-bold py-3 px-4 rounded-lg shadow-lg transition-all transform hover:-translate-y-1 active:translate-y-0 uppercase tracking-wide"
                >
                  Hit
                </button>
                <button
                  id="btn-stand"
                  type="button"
                  data-testid="btn-blackjack-stand"
                  onClick={handleStand}
                  className="flex-1 max-w-[150px] bg-gradient-to-t from-red-800 to-red-600 hover:from-red-700 hover:to-red-500 text-white font-bold py-3 px-4 rounded-lg shadow-lg transition-all transform hover:-translate-y-1 active:translate-y-0 uppercase tracking-wide"
                >
                  Stand
                </button>
              </div>
            )}

            {/* Result Phase */}
            {gameState === "gameOver" && (
              <div id="result-controls" className="flex justify-center">
                <button
                  id="btn-play-again"
                  type="button"
                  data-testid="btn-blackjack-play-again"
                  onClick={handlePlayAgain}
                  className="w-full max-w-xs bg-slate-700 hover:bg-slate-600 text-white border border-slate-500 font-bold py-3 px-8 rounded-lg shadow-lg transition-all transform hover:scale-105 active:scale-95 uppercase tracking-wide"
                >
                  Play Again
                </button>
              </div>
            )}

            {/* Collect Tokens Prompt when Out of Tokens */}
            {gameState === "betting" && balance <= 0 && (
              <div
                id="bankrupt-controls"
                className="flex flex-col items-center gap-2.5 mt-4 rounded-xl border border-yellow-500/30 bg-black/40 p-4 text-center"
              >
                <p className="text-xs text-slate-300 font-semibold">
                  Collect reward points &amp; tokens by purchasing from the Cards section or buying tokens:
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Link
                    href="/games/rewards#buy-tokens"
                    data-testid="btn-blackjack-buy-tokens"
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs py-2 px-4 rounded-lg shadow-md transition-colors"
                  >
                    🪙 Buy Tokens
                  </Link>
                  <Link
                    href="/cards"
                    data-testid="btn-blackjack-buy-cards"
                    className="bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xs py-2 px-4 rounded-lg shadow-md transition-colors"
                  >
                    💳 Buy Cards (+1,000 Pts)
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
