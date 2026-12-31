import { useState, useCallback, useEffect, useRef } from "react";
import { Link } from "wouter";
import { GameRewardsBar, useGameTokens } from "@/components/GameRewardsBar";

type Suit = "♠" | "♥" | "♦" | "♣";

interface PokerCard {
  suit: Suit;
  rank: number; // 2..14 (11=J, 12=Q, 13=K, 14=A)
  name: string;
}

interface HandEvaluation {
  category: number;
  name: string;
  score: number;
  cards: PokerCard[];
  groups: Array<{ rank: number; count: number }>;
}

type Phase = "preflop" | "flop" | "turn" | "river" | "showdown";

const SUITS: Suit[] = ["♠", "♥", "♦", "♣"];
const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const RANK_NAMES: Record<number, string> = { 11: "J", 12: "Q", 13: "K", 14: "A" };
const SUIT_COLORS: Record<Suit, string> = {
  "♠": "text-slate-800",
  "♣": "text-slate-800",
  "♥": "text-red-600",
  "♦": "text-red-600",
};

const BLIND = 20;

function createShuffledDeck(): PokerCard[] {
  const cards: PokerCard[] = [];
  for (const s of SUITS) {
    for (const r of RANKS) {
      cards.push({ suit: s, rank: r, name: RANK_NAMES[r] || r.toString() });
    }
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function getCombinations<T>(arr: T[], k: number): T[][] {
  const ret: T[][] = [];
  for (let i = 0; i < arr.length; i++) {
    if (k === 1) {
      ret.push([arr[i]]);
    } else {
      const sub = getCombinations(arr.slice(i + 1, arr.length), k - 1);
      for (let subI = 0; subI < sub.length; subI++) {
        const next = sub[subI];
        next.unshift(arr[i]);
        ret.push(next);
      }
    }
  }
  return ret;
}

function evaluate5Cards(inputCards: PokerCard[]): HandEvaluation {
  const cards = [...inputCards].sort((a, b) => b.rank - a.rank);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);

  let isStraight = false;
  let straightHigh = 0;
  if (
    cards[0].rank === 14 &&
    cards[1].rank === 5 &&
    cards[2].rank === 4 &&
    cards[3].rank === 3 &&
    cards[4].rank === 2
  ) {
    isStraight = true;
    straightHigh = 5;
  } else {
    isStraight = true;
    for (let i = 1; i < 5; i++) {
      if (cards[i - 1].rank - cards[i].rank !== 1) {
        isStraight = false;
        break;
      }
    }
    if (isStraight) straightHigh = cards[0].rank;
  }

  const counts: Record<number, number> = {};
  cards.forEach((c) => {
    counts[c.rank] = (counts[c.rank] || 0) + 1;
  });
  const groups = Object.keys(counts).map((r) => ({
    rank: parseInt(r, 10),
    count: counts[parseInt(r, 10)],
  }));
  groups.sort((a, b) => {
    if (a.count !== b.count) return b.count - a.count;
    return b.rank - a.rank;
  });

  let rankCategory = 0;
  let name = "";
  let score = 0;

  if (isStraight && isFlush && straightHigh === 14) {
    rankCategory = 9;
    name = "Royal Flush";
  } else if (isStraight && isFlush) {
    rankCategory = 8;
    name = "Straight Flush";
  } else if (groups[0].count === 4) {
    rankCategory = 7;
    name = "Four of a Kind";
  } else if (groups[0].count === 3 && groups[1].count === 2) {
    rankCategory = 6;
    name = "Full House";
  } else if (isFlush) {
    rankCategory = 5;
    name = "Flush";
  } else if (isStraight) {
    rankCategory = 4;
    name = "Straight";
  } else if (groups[0].count === 3) {
    rankCategory = 3;
    name = "Three of a Kind";
  } else if (groups[0].count === 2 && groups[1].count === 2) {
    rankCategory = 2;
    name = "Two Pair";
  } else if (groups[0].count === 2) {
    rankCategory = 1;
    name = "Pair";
  } else {
    rankCategory = 0;
    name = "High Card";
  }

  score += rankCategory * 10000000000;

  let multiplier = 100000000;
  for (const g of groups) {
    score += g.rank * multiplier;
    multiplier /= 100;
  }

  if (isStraight && straightHigh === 5) {
    score = rankCategory * 10000000000 + 5 * 100000000;
  } else if (isFlush || rankCategory === 0) {
    score =
      rankCategory * 10000000000 +
      cards[0].rank * 100000000 +
      cards[1].rank * 1000000 +
      cards[2].rank * 10000 +
      cards[3].rank * 100 +
      cards[4].rank;
  }

  return { category: rankCategory, name, score, cards, groups };
}

function evaluate7Cards(holeCards: PokerCard[], commCards: PokerCard[]): HandEvaluation | null {
  const allCards = [...holeCards, ...commCards];
  if (allCards.length < 5) return null;
  const combos = getCombinations(allCards, 5);
  let bestHand: HandEvaluation | null = null;

  for (const combo of combos) {
    const evalHand = evaluate5Cards([...combo]);
    if (!bestHand || evalHand.score > bestHand.score) {
      bestHand = evalHand;
    }
  }
  return bestHand;
}

function describePreflopHand(holeCards: PokerCard[]): string {
  if (holeCards.length < 2) return "-";
  const [c1, c2] = [...holeCards].sort((a, b) => b.rank - a.rank);
  if (c1.rank === c2.rank) {
    return `Pocket Pair (${c1.name}s)`;
  }
  const suited = c1.suit === c2.suit ? " Suited" : "";
  return `High Card ${c1.name}${suited}`;
}

export default function TexasHoldemPage() {
  const {
    tokens: playerTokens,
    setTokens: setPlayerTokens,
    isLoading: tokensLoading,
  } = useGameTokens(0);
  const [aiTokens, setAiTokens] = useState<number>(1000);
  const [pot, setPot] = useState<number>(0);
  const [currentBet, setCurrentBet] = useState<number>(0);
  const [playerContribution, setPlayerContribution] = useState<number>(0);
  const [aiContribution, setAiContribution] = useState<number>(0);

  const [playerHand, setPlayerHand] = useState<PokerCard[]>([]);
  const [aiHand, setAiHand] = useState<PokerCard[]>([]);
  const [communityCards, setCommunityCards] = useState<PokerCard[]>([]);

  const [phase, setPhase] = useState<Phase>("preflop");
  const [isPlayerTurn, setIsPlayerTurn] = useState<boolean>(true);
  const [revealAiHand, setRevealAiHand] = useState<boolean>(false);

  const [gameMessage, setGameMessage] = useState<string>("Welcome to the Table");
  const [aiActionText, setAiActionText] = useState<string>("");
  const [raiseInput, setRaiseInput] = useState<string>("50");

  const deckRef = useRef<PokerCard[]>([]);
  const timerRef = useRef<number | null>(null);
  const initializedRef = useRef<boolean>(false);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startNewHand = useCallback(
    (pStartingTokens: number, aStartingTokens: number) => {
      clearPendingTimer();
      if (pStartingTokens <= 0 || aStartingTokens <= 0) {
        setPhase("showdown");
        setIsPlayerTurn(false);
        setGameMessage(
          pStartingTokens <= 0
            ? "Collect tokens by purchasing from Cards section or clicking Buy Tokens above!"
            : "You bankrupted the AI! Click New AI Opponent to keep playing.",
        );
        return;
      }

      const freshDeck = createShuffledDeck();
      const pCards = [freshDeck.pop()!, freshDeck.pop()!];
      const aCards = [freshDeck.pop()!, freshDeck.pop()!];
      deckRef.current = freshDeck;

      const pBlind = Math.min(BLIND, pStartingTokens);
      const aBlind = Math.min(BLIND, aStartingTokens);
      const initialPot = pBlind + aBlind;

      setPlayerHand(pCards);
      setAiHand(aCards);
      setCommunityCards([]);
      setRevealAiHand(false);

      setPlayerTokens(pStartingTokens - pBlind);
      setAiTokens(aStartingTokens - aBlind);
      setPot(initialPot);
      setCurrentBet(Math.max(pBlind, aBlind));
      setPlayerContribution(pBlind);
      setAiContribution(aBlind);

      setPhase("preflop");
      setIsPlayerTurn(true);
      setAiActionText("Posted Blind (20)");
      setGameMessage("Preflop — Your turn to act");
    },
    [clearPendingTimer, setPlayerTokens],
  );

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
    return () => clearPendingTimer();
  }, [clearPendingTimer]);

  useEffect(() => {
    if (!tokensLoading && !initializedRef.current) {
      initializedRef.current = true;
      startNewHand(playerTokens, 1000);
    }
  }, [tokensLoading, playerTokens, startNewHand]);

  const resolveShowdown = useCallback(
    (
      pCards: PokerCard[],
      aCards: PokerCard[],
      commCards: PokerCard[],
      finalPot: number,
      pTok: number,
      aTok: number,
    ) => {
      setPhase("showdown");
      setRevealAiHand(true);
      setIsPlayerTurn(false);

      const pEval = evaluate7Cards(pCards, commCards);
      const aEval = evaluate7Cards(aCards, commCards);

      if (!pEval || !aEval) return;

      if (pEval.score > aEval.score) {
        setPlayerTokens(pTok + finalPot);
        setGameMessage(`You win ${finalPot} tokens with ${pEval.name}!`);
        setAiActionText(`AI had ${aEval.name}`);
      } else if (aEval.score > pEval.score) {
        setAiTokens(aTok + finalPot);
        setGameMessage(`AI wins ${finalPot} tokens with ${aEval.name}!`);
        setAiActionText(`AI shows ${aEval.name}`);
      } else {
        const half = Math.floor(finalPot / 2);
        setPlayerTokens(pTok + half);
        setAiTokens(aTok + (finalPot - half));
        setGameMessage(`Split Pot! Both have ${pEval.name}.`);
        setAiActionText(`Tie (${aEval.name})`);
      }
    },
    [],
  );

  const advanceStreet = useCallback(
    (
      currentPhase: Phase,
      pCards: PokerCard[],
      aCards: PokerCard[],
      commCards: PokerCard[],
      currentPot: number,
      pTok: number,
      aTok: number,
    ) => {
      setCurrentBet(0);
      setPlayerContribution(0);
      setAiContribution(0);

      if (currentPhase === "preflop") {
        const flop = [deckRef.current.pop()!, deckRef.current.pop()!, deckRef.current.pop()!];
        const nextComm = [...commCards, ...flop];
        setCommunityCards(nextComm);
        setPhase("flop");
        if (pTok === 0 || aTok === 0) {
          timerRef.current = window.setTimeout(() => {
            advanceStreet("flop", pCards, aCards, nextComm, currentPot, pTok, aTok);
          }, 700);
        } else {
          setIsPlayerTurn(true);
          setGameMessage("Flop dealt — Your turn");
        }
      } else if (currentPhase === "flop") {
        const turn = deckRef.current.pop()!;
        const nextComm = [...commCards, turn];
        setCommunityCards(nextComm);
        setPhase("turn");
        if (pTok === 0 || aTok === 0) {
          timerRef.current = window.setTimeout(() => {
            advanceStreet("turn", pCards, aCards, nextComm, currentPot, pTok, aTok);
          }, 700);
        } else {
          setIsPlayerTurn(true);
          setGameMessage("Turn dealt — Your turn");
        }
      } else if (currentPhase === "turn") {
        const river = deckRef.current.pop()!;
        const nextComm = [...commCards, river];
        setCommunityCards(nextComm);
        setPhase("river");
        if (pTok === 0 || aTok === 0) {
          timerRef.current = window.setTimeout(() => {
            resolveShowdown(pCards, aCards, nextComm, currentPot, pTok, aTok);
          }, 700);
        } else {
          setIsPlayerTurn(true);
          setGameMessage("River dealt — Final betting round");
        }
      } else if (currentPhase === "river") {
        resolveShowdown(pCards, aCards, commCards, currentPot, pTok, aTok);
      }
    },
    [resolveShowdown],
  );

  const triggerAiTurn = useCallback(
    (
      currentPhase: Phase,
      pCards: PokerCard[],
      aCards: PokerCard[],
      commCards: PokerCard[],
      currentPot: number,
      betLevel: number,
      pContrib: number,
      aContrib: number,
      pTok: number,
      aTok: number,
      playerJustRaised: boolean,
    ) => {
      setIsPlayerTurn(false);
      setGameMessage("Opponent is thinking...");

      timerRef.current = window.setTimeout(() => {
        const toCall = Math.max(0, betLevel - aContrib);

        // Evaluate AI hand strength
        let handStrength = 0; // 0 = weak, 1 = medium, 2 = strong
        if (commCards.length >= 3) {
          const evalHand = evaluate7Cards(aCards, commCards);
          if (evalHand) {
            if (evalHand.category >= 2) handStrength = 2;
            else if (evalHand.category === 1) handStrength = 1;
          }
        } else {
          const [c1, c2] = aCards;
          if (c1.rank === c2.rank || c1.rank >= 12 || c2.rank >= 12) handStrength = 1;
          if (c1.rank === c2.rank && c1.rank >= 10) handStrength = 2;
        }

        if (toCall > 0) {
          // AI faces a bet/raise from player
          if (toCall > aTok && handStrength === 0 && Math.random() < 0.45) {
            // Fold
            setAiActionText("AI Folds");
            setPlayerTokens(pTok + currentPot);
            setPhase("showdown");
            setGameMessage(`Opponent folded! You win ${currentPot} tokens!`);
            return;
          }

          if (toCall >= 150 && handStrength === 0 && Math.random() < 0.5) {
            setAiActionText("AI Folds");
            setPlayerTokens(pTok + currentPot);
            setPhase("showdown");
            setGameMessage(`Opponent folded! You win ${currentPot} tokens!`);
            return;
          }

          // Call (or raise if strong and not already re-raised)
          const actualCall = Math.min(toCall, aTok);
          const nextAiTok = aTok - actualCall;
          const nextPot = currentPot + actualCall;
          const nextAiContrib = aContrib + actualCall;

          if (!playerJustRaised && handStrength === 2 && nextAiTok >= 40 && pTok > 0 && Math.random() < 0.4) {
            const aiRaise = Math.min(40, nextAiTok, pTok);
            const finalAiTok = nextAiTok - aiRaise;
            const finalPot = nextPot + aiRaise;
            const finalAiContrib = nextAiContrib + aiRaise;

            setAiTokens(finalAiTok);
            setPot(finalPot);
            setAiContribution(finalAiContrib);
            setCurrentBet(finalAiContrib);
            setAiActionText(`AI Raises +${aiRaise}`);
            setIsPlayerTurn(true);
            setGameMessage(`AI raised by ${aiRaise}. Your turn!`);
            return;
          }

          setAiTokens(nextAiTok);
          setPot(nextPot);
          setAiContribution(nextAiContrib);
          setAiActionText(`AI Calls ${actualCall}`);

          advanceStreet(currentPhase, pCards, aCards, commCards, nextPot, pTok, nextAiTok);
        } else {
          // AI can check or bet
          if (handStrength >= 1 && aTok >= 40 && pTok > 0 && Math.random() < 0.35) {
            const aiBet = Math.min(40, aTok, pTok);
            const nextAiTok = aTok - aiBet;
            const nextPot = currentPot + aiBet;
            const nextAiContrib = aContrib + aiBet;

            setAiTokens(nextAiTok);
            setPot(nextPot);
            setAiContribution(nextAiContrib);
            setCurrentBet(nextAiContrib);
            setAiActionText(`AI Bets ${aiBet}`);
            setIsPlayerTurn(true);
            setGameMessage(`AI bet ${aiBet} tokens. Your turn!`);
            return;
          }

          setAiActionText("AI Checks");
          advanceStreet(currentPhase, pCards, aCards, commCards, currentPot, pTok, aTok);
        }
      }, 650);
    },
    [advanceStreet],
  );

  const handleFold = () => {
    if (!isPlayerTurn || phase === "showdown") return;
    clearPendingTimer();
    setAiTokens((prev) => prev + pot);
    setPhase("showdown");
    setIsPlayerTurn(false);
    setAiActionText("Wins Pot");
    setGameMessage("You folded. Opponent wins the pot.");
  };

  const handleCheckCall = () => {
    if (!isPlayerTurn || phase === "showdown") return;
    const toCall = Math.max(0, currentBet - playerContribution);
    const actualCall = Math.min(toCall, playerTokens);

    const nextPlayerTokens = playerTokens - actualCall;
    const nextPot = pot + actualCall;
    const nextPlayerContrib = playerContribution + actualCall;

    setPlayerTokens(nextPlayerTokens);
    setPot(nextPot);
    setPlayerContribution(nextPlayerContrib);

    if (toCall > 0) {
      // Player called AI's bet/raise -> round of betting complete, advance street
      advanceStreet(phase, playerHand, aiHand, communityCards, nextPot, nextPlayerTokens, aiTokens);
    } else {
      // Player checked -> AI gets to act
      triggerAiTurn(
        phase,
        playerHand,
        aiHand,
        communityCards,
        nextPot,
        currentBet,
        nextPlayerContrib,
        aiContribution,
        nextPlayerTokens,
        aiTokens,
        false,
      );
    }
  };

  const handleRaise = () => {
    if (!isPlayerTurn || phase === "showdown") return;
    const raiseAmount = parseInt(raiseInput, 10);
    if (Number.isNaN(raiseAmount) || raiseAmount <= 0) {
      setGameMessage("Enter a valid raise amount.");
      return;
    }

    const toCall = Math.max(0, currentBet - playerContribution);
    const totalNeeded = toCall + raiseAmount;

    if (totalNeeded > playerTokens) {
      setGameMessage("Not enough tokens for that raise!");
      return;
    }

    const nextPlayerTokens = playerTokens - totalNeeded;
    const nextPot = pot + totalNeeded;
    const nextPlayerContrib = playerContribution + totalNeeded;
    const nextBetLevel = Math.max(currentBet, nextPlayerContrib);

    setPlayerTokens(nextPlayerTokens);
    setPot(nextPot);
    setPlayerContribution(nextPlayerContrib);
    setCurrentBet(nextBetLevel);

    triggerAiTurn(
      phase,
      playerHand,
      aiHand,
      communityCards,
      nextPot,
      nextBetLevel,
      nextPlayerContrib,
      aiContribution,
      nextPlayerTokens,
      aiTokens,
      true,
    );
  };

  const handleNextHand = () => {
    startNewHand(playerTokens, aiTokens);
  };

  const handleRestartGame = () => {
    if (playerTokens <= 0) {
      startNewHand(500, 1000);
    } else {
      startNewHand(playerTokens, 1000);
    }
  };

  const currentHandEvaluationText = (() => {
    if (playerHand.length === 0) return "-";
    if (communityCards.length >= 3) {
      const evalHand = evaluate7Cards(playerHand, communityCards);
      return evalHand ? evalHand.name : "-";
    }
    return describePreflopHand(playerHand);
  })();

  const toCallAmount = Math.max(0, currentBet - playerContribution);
  const checkCallLabel = toCallAmount > 0 ? `Call ${Math.min(toCallAmount, playerTokens)}` : "Check";
  const isBankruptState = phase === "showdown" && (playerTokens <= 0 || aiTokens <= 0);

  return (
    <div
      className="min-h-[calc(100vh-54px)] flex flex-col justify-between p-2 sm:p-4 overflow-x-hidden pb-28"
      style={{
        background: "#0f172a",
        color: "#f8fafc",
      }}
    >
      <style>{`
        .casino-title {
          font-family: 'Black Takora', 'Playfair Display', serif;
          text-shadow: 0 2px 4px rgba(0,0,0,0.8);
        }
        .poker-table {
          background: radial-gradient(ellipse at center, #14532d 0%, #064e3b 100%);
          box-shadow: inset 0 0 50px rgba(0,0,0,0.8), 0 10px 30px rgba(0,0,0,0.5);
          border: 8px solid #451a03;
          border-radius: 999px;
        }
        @media (max-width: 768px) {
          .poker-table {
            border-radius: 40px;
          }
        }
        .card-enter {
          animation: dealCard 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
          opacity: 0;
          transform: translateY(-30px) scale(0.8) rotate(-10deg);
        }
        @keyframes dealCard {
          to {
            opacity: 1;
            transform: translateY(0) scale(1) rotate(0deg);
          }
        }
        .playing-card {
          width: 4rem;
          height: 5.6rem;
          flex-shrink: 0;
          border-radius: 0.5rem;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.5);
          background-color: white;
          position: relative;
          user-select: none;
        }
        @media (min-width: 640px) {
          .playing-card {
            width: 5rem;
            height: 7rem;
          }
        }
        .card-hidden {
          background: #1e293b;
          border: 2px solid #475569;
          background-image: repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(255,255,255,0.05) 10px, rgba(255,255,255,0.05) 20px);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .chip {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 2px dashed #fbbf24;
          background: #d97706;
          display: inline-block;
          box-shadow: 0 2px 4px rgba(0,0,0,0.4);
        }
      `}</style>

      {/* Quick Game Switcher & Header */}
      <header className="text-center mb-4 sm:mb-6 pt-2 flex flex-col items-center gap-3">
        <GameRewardsBar
          activeGame="texas-holdem"
          tokens={playerTokens}
          onTokensUpdate={setPlayerTokens}
          defaultExpanded={true}
        />

        <h1 className="casino-title text-3xl sm:text-4xl text-yellow-500 font-bold">
          ComicsCC
          <br />
          <span className="text-xl sm:text-2xl text-yellow-400 italic font-normal tracking-wider">
            Texas Hold&apos;em
          </span>
        </h1>
      </header>

      {/* Main Game Area */}
      <main className="flex-1 w-full max-w-5xl mx-auto relative flex flex-col items-center justify-center">
        {/* The Table */}
        <div className="poker-table w-full max-w-4xl min-h-[480px] flex flex-col justify-between relative p-6 sm:p-10 mb-6">
          {/* AI Opponent Area (Top) */}
          <div className="flex flex-col items-center gap-2 -mt-4 z-10">
            <div className="bg-black/60 px-4 py-1.5 rounded-full border border-white/10 flex items-center gap-3 backdrop-blur-sm">
              <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center font-bold text-slate-300 shadow-inner">
                AI
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-slate-400 font-semibold uppercase">Opponent</span>
                <span className="text-yellow-400 font-bold text-sm">
                  💰{" "}
                  <span id="ai-tokens" data-testid="text-ai-tokens">
                    {aiTokens}
                  </span>
                </span>
              </div>
            </div>

            <div id="ai-hand" className="flex gap-2 justify-center h-24 sm:h-28 items-center">
              {aiHand.map((card, idx) =>
                revealAiHand ? (
                  <div
                    key={`ai-card-${idx}-${card.suit}-${card.rank}`}
                    className="card-enter playing-card flex flex-col justify-between p-1 sm:p-2 border border-slate-200"
                    style={{ animationDelay: `${idx * 100}ms` }}
                    data-testid={`ai-card-${idx}`}
                  >
                    <div className={`${SUIT_COLORS[card.suit]} text-sm sm:text-lg font-bold leading-none`}>
                      {card.name}
                      <br />
                      <span className="text-xs sm:text-base">{card.suit}</span>
                    </div>
                    <div className={`${SUIT_COLORS[card.suit]} text-3xl flex justify-center items-center h-full`}>
                      {card.suit}
                    </div>
                    <div
                      className={`${SUIT_COLORS[card.suit]} text-sm sm:text-lg font-bold leading-none text-right rotate-180`}
                    >
                      {card.name}
                      <br />
                      <span className="text-xs sm:text-base">{card.suit}</span>
                    </div>
                  </div>
                ) : (
                  <div
                    key={`ai-hidden-${idx}`}
                    className="card-enter playing-card card-hidden"
                    style={{ animationDelay: `${idx * 100}ms` }}
                    data-testid={`ai-card-hidden-${idx}`}
                  >
                    <div className="text-slate-500 font-serif font-bold text-xl opacity-50">AR</div>
                  </div>
                ),
              )}
            </div>

            <div
              id="ai-action-text"
              data-testid="text-ai-action"
              className="h-6 text-sm font-bold text-blue-300 drop-shadow-md"
            >
              {aiActionText}
            </div>
          </div>

          {/* Community Cards & Pot (Center) */}
          <div className="flex flex-col items-center gap-4 my-4 z-10">
            <div className="flex flex-col items-center">
              <span className="text-xs text-green-300/70 font-bold uppercase tracking-[0.2em] mb-1">
                Total Pot
              </span>
              <div className="bg-black/70 px-6 py-2 rounded-full border-2 border-yellow-600/50 flex items-center gap-2 shadow-[0_0_15px_rgba(202,138,4,0.3)]">
                <div className="chip" />
                <span
                  id="pot-display"
                  data-testid="text-pot-display"
                  className="text-yellow-500 font-bold text-xl sm:text-2xl"
                >
                  {pot}
                </span>
              </div>
            </div>

            <div
              id="community-cards"
              className="flex gap-1 sm:gap-2 justify-center h-24 sm:h-28 items-center"
            >
              {[0, 1, 2, 3, 4].map((slotIdx) => {
                const card = communityCards[slotIdx];
                if (!card) {
                  return (
                    <div
                      key={`comm-empty-${slotIdx}`}
                      className="playing-card border-2 border-dashed border-white/20 bg-transparent shadow-none"
                      data-testid={`community-slot-empty-${slotIdx}`}
                    />
                  );
                }
                return (
                  <div
                    key={`comm-${slotIdx}-${card.suit}-${card.rank}`}
                    className="card-enter playing-card flex flex-col justify-between p-1 sm:p-2 border border-slate-200"
                    style={{ animationDelay: `${slotIdx * 80}ms` }}
                    data-testid={`community-card-${slotIdx}`}
                  >
                    <div className={`${SUIT_COLORS[card.suit]} text-sm sm:text-lg font-bold leading-none`}>
                      {card.name}
                      <br />
                      <span className="text-xs sm:text-base">{card.suit}</span>
                    </div>
                    <div className={`${SUIT_COLORS[card.suit]} text-3xl flex justify-center items-center h-full`}>
                      {card.suit}
                    </div>
                    <div
                      className={`${SUIT_COLORS[card.suit]} text-sm sm:text-lg font-bold leading-none text-right rotate-180`}
                    >
                      {card.name}
                      <br />
                      <span className="text-xs sm:text-base">{card.suit}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              id="game-message"
              data-testid="text-holdem-message"
              className="min-h-8 text-center text-lg sm:text-xl font-bold text-white drop-shadow-[0_2px_2px_rgba(0,0,0,1)] transition-all duration-300"
            >
              {gameMessage}
            </div>
          </div>

          {/* Player Area (Bottom) */}
          <div className="flex flex-col items-center gap-2 -mb-4 z-10">
            <div id="player-hand" className="flex gap-2 justify-center h-24 sm:h-28 items-center">
              {playerHand.length === 0 ? (
                <>
                  <div className="playing-card border-2 border-dashed border-white/20 bg-transparent shadow-none" />
                  <div className="playing-card border-2 border-dashed border-white/20 bg-transparent shadow-none" />
                </>
              ) : (
                playerHand.map((card, idx) => (
                  <div
                    key={`player-card-${idx}-${card.suit}-${card.rank}`}
                    className="card-enter playing-card flex flex-col justify-between p-1 sm:p-2 border border-slate-200"
                    style={{ animationDelay: `${idx * 100}ms` }}
                    data-testid={`holdem-player-card-${idx}`}
                  >
                    <div className={`${SUIT_COLORS[card.suit]} text-sm sm:text-lg font-bold leading-none`}>
                      {card.name}
                      <br />
                      <span className="text-xs sm:text-base">{card.suit}</span>
                    </div>
                    <div className={`${SUIT_COLORS[card.suit]} text-3xl flex justify-center items-center h-full`}>
                      {card.suit}
                    </div>
                    <div
                      className={`${SUIT_COLORS[card.suit]} text-sm sm:text-lg font-bold leading-none text-right rotate-180`}
                    >
                      {card.name}
                      <br />
                      <span className="text-xs sm:text-base">{card.suit}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="bg-black/60 px-4 py-1.5 rounded-full border border-white/10 flex items-center gap-3 backdrop-blur-sm mt-2">
              <div className="flex flex-col text-right">
                <span className="text-xs text-slate-400 font-semibold uppercase">You</span>
                <span className="text-yellow-400 font-bold text-sm">
                  💰{" "}
                  <span id="player-tokens" data-testid="text-player-tokens">
                    {playerTokens}
                  </span>
                </span>
              </div>
              <div className="w-8 h-8 bg-blue-800 rounded-full flex items-center justify-center font-bold text-white shadow-inner">
                P1
              </div>
            </div>
          </div>

          {/* Table Edge Overlay */}
          <div className="absolute inset-0 rounded-full pointer-events-none shadow-[inset_0_0_80px_rgba(0,0,0,0.6)] hidden lg:block" />
        </div>

        {/* Controls Bar */}
        <div className="fixed bottom-0 left-0 w-full bg-slate-900/95 backdrop-blur-md border-t border-slate-700 p-4 shadow-[0_-10px_30px_rgba(0,0,0,0.5)] z-40">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Hand Info */}
            <div className="text-slate-400 text-xs sm:text-sm font-semibold">
              Current Hand:{" "}
              <span
                id="current-hand-eval"
                data-testid="text-current-hand-eval"
                className="text-white"
              >
                {currentHandEvaluationText}
              </span>
            </div>

            {/* Action Buttons */}
            {phase !== "showdown" && (
              <div
                id="controls-betting"
                className="flex-1 flex justify-center gap-2 sm:gap-4 w-full"
              >
                <button
                  id="btn-fold"
                  type="button"
                  data-testid="btn-holdem-fold"
                  disabled={!isPlayerTurn}
                  onClick={handleFold}
                  className="flex-1 max-w-[100px] bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white font-bold py-2 sm:py-3 px-2 sm:px-4 rounded-lg shadow-lg border border-slate-500 transition-colors uppercase text-xs sm:text-sm"
                >
                  Fold
                </button>
                <button
                  id="btn-check-call"
                  type="button"
                  data-testid="btn-holdem-check-call"
                  disabled={!isPlayerTurn}
                  onClick={handleCheckCall}
                  className="flex-1 max-w-[120px] bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold py-2 sm:py-3 px-2 sm:px-4 rounded-lg shadow-lg border border-blue-400 transition-colors uppercase text-xs sm:text-sm"
                >
                  {checkCallLabel}
                </button>

                <div className="flex items-center gap-2 flex-1 max-w-[200px]">
                  <input
                    type="number"
                    id="raise-input"
                    data-testid="input-holdem-raise"
                    value={raiseInput}
                    min={10}
                    step={10}
                    onChange={(e) => setRaiseInput(e.target.value)}
                    className="w-full bg-slate-950 border border-yellow-600 rounded-lg py-2 px-2 text-white font-bold text-center h-full"
                  />
                  <button
                    id="btn-raise"
                    type="button"
                    data-testid="btn-holdem-raise"
                    disabled={!isPlayerTurn || playerTokens <= toCallAmount}
                    onClick={handleRaise}
                    className="bg-yellow-600 hover:bg-yellow-500 disabled:opacity-50 text-slate-900 font-bold py-2 sm:py-3 px-2 sm:px-4 rounded-lg shadow-[0_0_10px_rgba(202,138,4,0.4)] transition-colors uppercase text-xs sm:text-sm h-full"
                  >
                    Raise
                  </button>
                </div>
              </div>
            )}

            {/* Next Hand Button */}
            {phase === "showdown" && !isBankruptState && (
              <div id="controls-next" className="w-full sm:w-auto flex justify-center">
                <button
                  id="btn-next-hand"
                  type="button"
                  data-testid="btn-holdem-next-hand"
                  onClick={handleNextHand}
                  className="w-full sm:w-auto bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-8 rounded-lg shadow-[0_0_15px_rgba(22,163,7,0.4)] transition-transform transform hover:scale-105 uppercase tracking-wide"
                >
                  Deal Next Hand
                </button>
              </div>
            )}

            {/* Bankrupt or New AI Opponent */}
            {isBankruptState && (
              <div id="controls-restart" className="w-full sm:w-auto flex flex-wrap justify-center gap-2">
                {playerTokens <= 0 ? (
                  <>
                    <Link
                      href="/games/rewards#buy-tokens"
                      data-testid="btn-holdem-buy-tokens"
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-2.5 px-5 rounded-lg shadow-lg uppercase tracking-wide text-xs sm:text-sm"
                    >
                      🪙 Buy Tokens
                    </Link>
                    <Link
                      href="/cards"
                      data-testid="btn-holdem-buy-cards"
                      className="bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold py-2.5 px-5 rounded-lg shadow-lg uppercase tracking-wide text-xs sm:text-sm"
                    >
                      💳 Buy Cards (+1,000 Pts)
                    </Link>
                  </>
                ) : (
                  <button
                    id="btn-restart"
                    type="button"
                    data-testid="btn-holdem-restart"
                    onClick={handleRestartGame}
                    className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-8 rounded-lg shadow-lg transition-transform transform hover:scale-105 uppercase tracking-wide"
                  >
                    New AI Opponent (Keep Tokens)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
