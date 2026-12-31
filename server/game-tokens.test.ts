import assert from "node:assert/strict";
import test from "node:test";
import {
  GAME_REWARD_TIERS,
  TOKEN_PACKAGES,
  awardGameTokens,
  calculateShopRewardPoints,
  calculateTokenPurchase,
  ensureUserGameTokensInitialized,
  getUserGameTokens,
} from "./game-tokens.js";

test("GAME_REWARD_TIERS defines valid progressive thresholds and card counts", () => {
  assert.equal(GAME_REWARD_TIERS[1].pointsCost, 6000);
  assert.equal(GAME_REWARD_TIERS[1].cardsCount, 1);
  assert.equal(GAME_REWARD_TIERS[2].pointsCost, 12000);
  assert.equal(GAME_REWARD_TIERS[2].cardsCount, 3);
  assert.equal(GAME_REWARD_TIERS[3].pointsCost, 28000);
  assert.equal(GAME_REWARD_TIERS[3].cardsCount, 5);
});

test("calculateShopRewardPoints returns 0 when both itemsCount and totalCents are zero or negative", () => {
  assert.equal(calculateShopRewardPoints(0, 0), 0);
  assert.equal(calculateShopRewardPoints(-2, -500), 0);
  assert.equal(calculateShopRewardPoints(Number.NaN, Number.NaN), 0);
});

test("calculateShopRewardPoints enforces 1,000 points minimum per purchased unit", () => {
  // 1 item at $5.00 (500 cents) -> unit floor (1,000) > spend (500)
  assert.equal(calculateShopRewardPoints(1, 500), 1000);
  // 3 items at $12.00 (1,200 cents) -> unit floor (3,000) > spend (1,200)
  assert.equal(calculateShopRewardPoints(3, 1200), 3000);
  // 0 explicit items but positive spend still awards at least 1,000 points minimum
  assert.equal(calculateShopRewardPoints(0, 250), 1000);
});

test("calculateShopRewardPoints scales with dollar spend when spend exceeds unit floor", () => {
  // 1 item at $45.00 (4,500 cents) -> spend (4,500) > unit floor (1,000)
  assert.equal(calculateShopRewardPoints(1, 4500), 4500);
  // 2 items at $35.50 (3,550 cents) -> spend (3,550) > unit floor (2,000)
  assert.equal(calculateShopRewardPoints(2, 3550), 3550);
});

test("calculateTokenPurchase resolves predefined token packages accurately", () => {
  const pkg1000 = calculateTokenPurchase({ packageId: "pkg_1000" });
  assert.deepEqual(pkg1000, {
    tokensToBuy: TOKEN_PACKAGES.pkg_1000.tokens,
    costCents: TOKEN_PACKAGES.pkg_1000.priceCents,
    purchaseLabel: TOKEN_PACKAGES.pkg_1000.label,
  });

  const pkgWithWhitespace = calculateTokenPurchase({ packageId: "  pkg_28000 " });
  assert.deepEqual(pkgWithWhitespace, {
    tokensToBuy: 28000,
    costCents: 9500,
    purchaseLabel: "28,000 Tokens ($95.00)",
  });
});

test("calculateTokenPurchase computes custom dollar token purchases at 200 tokens per dollar", () => {
  const customMin = calculateTokenPurchase({ amountDollars: 1 });
  assert.deepEqual(customMin, {
    tokensToBuy: 200,
    costCents: 100,
    purchaseLabel: "200 Tokens ($1.00)",
  });

  const customFractional = calculateTokenPurchase({ amountDollars: 12.5 });
  assert.deepEqual(customFractional, {
    tokensToBuy: 2500,
    costCents: 1250,
    purchaseLabel: "2,500 Tokens ($12.50)",
  });

  const customMax = calculateTokenPurchase({ amountDollars: 5000 });
  assert.deepEqual(customMax, {
    tokensToBuy: 1000000,
    costCents: 500000,
    purchaseLabel: "1,000,000 Tokens ($5000.00)",
  });
});

test("calculateTokenPurchase rejects out-of-range or malformed inputs", () => {
  assert.equal(calculateTokenPurchase({}), null);
  assert.equal(calculateTokenPurchase({ packageId: "unknown_pkg" }), null);
  assert.equal(calculateTokenPurchase({ amountDollars: 0.99 }), null);
  assert.equal(calculateTokenPurchase({ amountDollars: 0 }), null);
  assert.equal(calculateTokenPurchase({ amountDollars: -10 }), null);
  assert.equal(calculateTokenPurchase({ amountDollars: 5000.01 }), null);
  assert.equal(calculateTokenPurchase({ amountDollars: Number.NaN }), null);
  assert.equal(calculateTokenPurchase({ amountDollars: Number.POSITIVE_INFINITY }), null);
});

test("ensureUserGameTokensInitialized and awardGameTokens seed and increment balances via queryable", async () => {
  let storedTokens = 0;
  let seeded = false;
  const purchasedCards = 4;

  const mockQueryable = {
    query: async (sql: string, params?: any[]) => {
      if (sql.includes("SELECT COUNT(*)::int AS count FROM cards")) {
        return { rows: [{ count: purchasedCards }] };
      }
      if (sql.includes("INSERT INTO user_game_tokens") && sql.includes("DO NOTHING")) {
        if (!seeded) {
          storedTokens = Number(params?.[1] ?? 0);
          seeded = true;
        }
        return { rows: [] };
      }
      if (sql.includes("UPDATE user_game_tokens") && sql.includes("seeded_from_purchases = false")) {
        if (!seeded) {
          storedTokens = Number(params?.[1] ?? 0);
          seeded = true;
        }
        return { rows: [] };
      }
      if (sql.includes("SELECT tokens FROM user_game_tokens")) {
        return { rows: [{ tokens: storedTokens }] };
      }
      if (sql.includes("RETURNING tokens")) {
        const add = Number(params?.[1] ?? 0);
        const floor = Number(params?.[2] ?? 0);
        storedTokens = Math.max(storedTokens, floor) + add;
        return { rows: [{ tokens: storedTokens }] };
      }
      return { rows: [] };
    },
  };

  const initResult = await ensureUserGameTokensInitialized(7, mockQueryable);
  assert.deepEqual(initResult, { tokens: 4000, purchasedCardsCount: 4 });

  const afterAward = await awardGameTokens(7, 1500, 0, mockQueryable);
  assert.equal(afterAward, 5500);

  // Zero or negative award leaves balance unchanged
  const afterZeroAward = await awardGameTokens(7, 0, 0, mockQueryable);
  assert.equal(afterZeroAward, 5500);

  const currentBalance = await getUserGameTokens(7, mockQueryable);
  assert.equal(currentBalance, 5500);
});
