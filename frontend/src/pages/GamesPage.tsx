import { useState, useCallback, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { GameRewardsBar, useGameTokens } from "@/components/GameRewardsBar";

interface PlayingCard {
  suit: "♥" | "♦" | "♠" | "♣";
  value: number;
  display: string;
  color: string;
}

type GameState = "betting" | "guessing" | "result";
type MessageType = "normal" | "win" | "lose" | "tie";

const SUITS: Array<"♥" | "♦" | "♠" | "♣"> = ["♥", "♦", "♠", "♣"];
const VALUES = [
  { val: 2, display: "2" },
  { val: 3, display: "3" },
  { val: 4, display: "4" },
  { val: 5, display: "5" },
  { val: 6, display: "6" },
  { val: 7, display: "7" },
  { val: 8, display: "8" },
  { val: 9, display: "9" },
  { val: 10, display: "10" },
  { val: 11, display: "J" },
  { val: 12, display: "Q" },
  { val: 13, display: "K" },
  { val: 14, display: "A" },
];

function createShuffledDeck(): PlayingCard[] {
  const newDeck: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (const value of VALUES) {
      newDeck.push({
        suit,
        value: value.val,
        display: value.display,
        color: suit === "♥" || suit === "♦" ? "text-red-600" : "text-slate-900",
      });
    }
  }
  for (let i = newDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
  }
  return newDeck;
}

export default function GamesPage() {
  const [location] = useLocation();
  const { tokens: balance, setTokens: setBalance } = useGameTokens(0);
  const [wagerInput, setWagerInput] = useState<string>("10");
  const [currentWager, setCurrentWager] = useState<number>(10);
  const [deck, setDeck] = useState<PlayingCard[]>(() => createShuffledDeck());
  const [card1, setCard1] = useState<PlayingCard | null>(null);
  const [card2, setCard2] = useState<PlayingCard | null>(null);
  const [gameState, setGameState] = useState<GameState>("betting");
  const [message, setMessage] = useState<{ text: string; type: MessageType }>({
    text: "Place your wager to begin!",
    type: "normal",
  });

  useEffect(() => {
    // Ensure Playfair Display font is loaded if not already present
    const id = "playfair-display-font";
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;1,700&display=swap";
      document.head.appendChild(link);
    }
  }, []);

  const drawFromDeck = useCallback(
    (currentDeck: PlayingCard[]): { drawn: PlayingCard; remaining: PlayingCard[] } => {
      const workingDeck = currentDeck.length === 0 ? createShuffledDeck() : [...currentDeck];
      const drawn = workingDeck.pop()!;
      return { drawn, remaining: workingDeck };
    },
    [],
  );

  const handleDeal = () => {
    const rawWager = parseInt(wagerInput, 10);
    if (Number.isNaN(rawWager) || rawWager <= 0) {
      setMessage({ text: "Please enter a valid wager.", type: "lose" });
      return;
    }
    if (rawWager > balance) {
      setMessage({ text: "You don't have enough tokens!", type: "lose" });
      setWagerInput(String(balance));
      return;
    }

    const { drawn, remaining } = drawFromDeck(deck);
    setDeck(remaining);
    setCurrentWager(rawWager);
    setBalance((prev) => prev - rawWager);
    setCard1(drawn);
    setCard2(null);
    setGameState("guessing");
    setMessage({
      text: `Wager: ${rawWager} tokens. Higher or Lower?`,
      type: "normal",
    });
  };

  const handleGuess = (guess: "higher" | "lower") => {
    if (!card1) return;
    const { drawn, remaining } = drawFromDeck(deck);
    setDeck(remaining);
    setCard2(drawn);
    setGameState("result");

    if (drawn.value === card1.value) {
      setBalance((prev) => prev + currentWager);
      setMessage({ text: "Tie! Tokens refunded.", type: "tie" });
    } else if (
      (guess === "higher" && drawn.value > card1.value) ||
      (guess === "lower" && drawn.value < card1.value)
    ) {
      const winnings = currentWager * 2;
      setBalance((prev) => prev + winnings);
      setMessage({ text: `You Win! +${winnings} tokens!`, type: "win" });
    } else {
      setMessage({ text: "You Lose!", type: "lose" });
    }
  };

  const handlePlayAgain = () => {
    setCard1(null);
    setCard2(null);
    setGameState("betting");
    setMessage({ text: "Place your wager for the next round!", type: "normal" });
    const parsed = parseInt(wagerInput, 10);
    if (parsed > balance) {
      setWagerInput(String(balance > 0 ? balance : 10));
    }
  };

  const handleBankruptRescue = () => {
    setBalance((prev) => prev + 50);
    setWagerInput("10");
    setMessage({ text: "Bankrupt rescue! 50 tokens added.", type: "win" });
  };

  const messageClassName =
    message.type === "win"
      ? "text-2xl font-bold text-yellow-400 drop-shadow-md"
      : message.type === "lose"
        ? "text-2xl font-bold text-red-400 drop-shadow-md"
        : message.type === "tie"
          ? "text-2xl font-bold text-blue-300 drop-shadow-md"
          : "text-lg font-semibold text-slate-300";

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
          animation: hiLowSlideIn 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
          opacity: 0;
          transform: translateY(-20px) scale(0.9);
        }
        @keyframes hiLowSlideIn {
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      <GameRewardsBar
        activeGame={location === "/games/rewards" ? "rewards" : "hi-or-low"}
        tokens={balance}
        onTokensUpdate={setBalance}
        defaultExpanded={true}
      />

      <div className="max-w-md w-full bg-slate-900/80 backdrop-blur-sm border border-yellow-600/30 rounded-2xl overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.5)]">
        {/* Header */}
        <div className="bg-gradient-to-b from-slate-800 to-slate-900 p-6 text-center border-b border-yellow-600/30">
          <h1 className="casino-title text-3xl text-yellow-500 font-bold mb-2">
            AnonymousRoad
            <br />
            <span className="text-xl text-yellow-400 italic font-normal">Hi or Low</span>
          </h1>
          <div className="inline-flex items-center justify-center gap-2 bg-black/40 px-4 py-2 rounded-full border border-yellow-500/20">
            <span className="text-yellow-500 font-bold text-lg">💰 Tokens:</span>
            <span
              id="balance-display"
              data-testid="text-token-balance"
              className="text-white font-bold text-xl tracking-wider"
            >
              {balance}
            </span>
          </div>
        </div>

        {/* Game Area */}
        <div className="p-6">
          {/* Cards Display */}
          <div className="flex justify-center gap-4 h-48 mb-8" id="cards-container">
            {card1 ? (
              <div
                key={`card1-${card1.suit}-${card1.display}`}
                className="card-enter w-32 h-48 bg-white rounded-xl shadow-[0_5px_15px_rgba(0,0,0,0.4)] flex flex-col justify-between p-2 select-none"
                data-testid="card-slot-1"
              >
                <div className={`${card1.color} text-lg font-bold leading-none`}>
                  {card1.display}
                  <br />
                  {card1.suit}
                </div>
                <div className={`${card1.color} text-5xl flex justify-center items-center h-full`}>
                  {card1.suit}
                </div>
                <div className={`${card1.color} text-lg font-bold leading-none text-right rotate-180`}>
                  {card1.display}
                  <br />
                  {card1.suit}
                </div>
              </div>
            ) : (
              <div
                className="w-32 h-48 border-2 border-dashed border-white/20 rounded-xl flex items-center justify-center text-white/30"
                data-testid="card-slot-1-empty"
              >
                Card 1
              </div>
            )}

            {card2 ? (
              <div
                key={`card2-${card2.suit}-${card2.display}`}
                className="card-enter w-32 h-48 bg-white rounded-xl shadow-[0_5px_15px_rgba(0,0,0,0.4)] flex flex-col justify-between p-2 select-none"
                style={{ animationDelay: "100ms" }}
                data-testid="card-slot-2"
              >
                <div className={`${card2.color} text-lg font-bold leading-none`}>
                  {card2.display}
                  <br />
                  {card2.suit}
                </div>
                <div className={`${card2.color} text-5xl flex justify-center items-center h-full`}>
                  {card2.suit}
                </div>
                <div className={`${card2.color} text-lg font-bold leading-none text-right rotate-180`}>
                  {card2.display}
                  <br />
                  {card2.suit}
                </div>
              </div>
            ) : (
              <div
                className="w-32 h-48 border-2 border-dashed border-white/20 rounded-xl flex items-center justify-center text-white/30"
                data-testid="card-slot-2-empty"
              >
                Card 2
              </div>
            )}
          </div>

          {/* Messages */}
          <div
            id="message-container"
            className="text-center h-12 mb-4 flex items-center justify-center transition-all duration-300"
          >
            <p id="game-message" data-testid="text-game-message" className={messageClassName}>
              {message.text}
            </p>
          </div>

          {/* Controls: Betting Phase */}
          {gameState === "betting" && (
            <div id="betting-controls" className="space-y-4">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="wager-input"
                  className="text-sm text-slate-400 font-semibold uppercase tracking-wider text-center"
                >
                  Your Wager
                </label>
                <div className="flex gap-2 justify-center">
                  <input
                    type="number"
                    id="wager-input"
                    data-testid="input-wager"
                    value={wagerInput}
                    min={1}
                    onChange={(e) => setWagerInput(e.target.value)}
                    className="w-24 bg-black/50 border border-yellow-600/50 rounded-lg text-center text-xl font-bold text-white focus:outline-none focus:border-yellow-400 transition-colors"
                  />
                  <button
                    id="btn-deal"
                    type="button"
                    data-testid="btn-deal"
                    disabled={balance <= 0}
                    onClick={handleDeal}
                    className={`bg-gradient-to-r from-yellow-600 to-yellow-500 hover:from-yellow-500 hover:to-yellow-400 text-slate-900 font-bold py-2 px-6 rounded-lg shadow-[0_0_15px_rgba(234,179,8,0.3)] transition-all transform hover:scale-105 active:scale-95 ${
                      balance <= 0 ? "opacity-50 cursor-not-allowed" : ""
                    }`}
                  >
                    Deal
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Controls: Guessing Phase */}
          {gameState === "guessing" && (
            <div id="guessing-controls" className="flex flex-col gap-4">
              <p className="text-center text-slate-300 mb-2">
                Will the next card be higher or lower?
              </p>
              <div className="flex gap-4 justify-center">
                <button
                  id="btn-higher"
                  type="button"
                  data-testid="btn-higher"
                  onClick={() => handleGuess("higher")}
                  className="flex-1 bg-gradient-to-t from-emerald-700 to-emerald-500 hover:from-emerald-600 hover:to-emerald-400 text-white font-bold py-3 px-4 rounded-lg shadow-lg transition-all transform hover:-translate-y-1 active:translate-y-0"
                >
                  ⬆ Higher
                </button>
                <button
                  id="btn-lower"
                  type="button"
                  data-testid="btn-lower"
                  onClick={() => handleGuess("lower")}
                  className="flex-1 bg-gradient-to-t from-red-800 to-red-600 hover:from-red-700 hover:to-red-500 text-white font-bold py-3 px-4 rounded-lg shadow-lg transition-all transform hover:-translate-y-1 active:translate-y-0"
                >
                  ⬇ Lower
                </button>
              </div>
            </div>
          )}

          {/* Controls: Result Phase */}
          {gameState === "result" && (
            <div id="result-controls" className="flex justify-center mt-4">
              <button
                id="btn-play-again"
                type="button"
                data-testid="btn-play-again"
                onClick={handlePlayAgain}
                className="bg-slate-700 hover:bg-slate-600 text-white border border-slate-500 font-bold py-3 px-8 rounded-lg shadow-lg transition-all transform hover:scale-105 active:scale-95"
              >
                Play Again
              </button>
            </div>
          )}

          {/* Collect Tokens Prompt when Out of Tokens */}
          {gameState === "betting" && balance <= 0 && (
            <div
              id="bankrupt-container"
              className="flex flex-col items-center gap-2.5 mt-6 rounded-xl border border-yellow-500/30 bg-black/40 p-4 text-center"
            >
              <p className="text-xs text-slate-300 font-semibold">
                Collect reward points &amp; tokens by purchasing from the Cards section or buying tokens:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Link
                  href="/games/rewards#buy-tokens"
                  data-testid="btn-bankrupt-buy-tokens"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs py-2 px-4 rounded-lg shadow-md transition-colors"
                >
                  🪙 Buy Tokens
                </Link>
                <Link
                  href="/cards"
                  data-testid="btn-bankrupt-buy-cards"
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
  );
}
