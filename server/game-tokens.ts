import { pool } from "./db.js";

export const GAME_REWARD_TIERS: Record<
  number,
  { tier: number; pointsCost: number; cardsCount: number; label: string }
> = {
  1: { tier: 1, pointsCost: 6000, cardsCount: 1, label: "Tier 1 Ticket (1 Card)" },
  2: { tier: 2, pointsCost: 12000, cardsCount: 3, label: "Tier 2 Ticket (3 Cards)" },
  3: { tier: 3, pointsCost: 28000, cardsCount: 5, label: "Tier 3 Ticket (5 Cards)" },
};

export const TOKEN_PACKAGES: Record<
  string,
  { id: string; tokens: number; priceCents: number; label: string }
> = {
  pkg_1000: { id: "pkg_1000", tokens: 1000, priceCents: 500, label: "1,000 Tokens ($5.00)" },
  pkg_3500: { id: "pkg_3500", tokens: 3500, priceCents: 1500, label: "3,500 Tokens ($15.00)" },
  pkg_6000: { id: "pkg_6000", tokens: 6000, priceCents: 2500, label: "6,000 Tokens ($25.00)" },
  pkg_12000: { id: "pkg_12000", tokens: 12000, priceCents: 4500, label: "12,000 Tokens ($45.00)" },
  pkg_28000: { id: "pkg_28000", tokens: 28000, priceCents: 9500, label: "28,000 Tokens ($95.00)" },
};

/**
 * Calculates reward points for a shop purchase (cards, logs/products, cart, or ACH).
 * Awards 1,000 points per item minimum, or 100 points per $1.00 spent, whichever is higher.
 */
export function calculateShopRewardPoints(itemsCount: number, totalCents: number): number {
  const safeItems = Math.max(0, Math.floor(Number(itemsCount) || 0));
  const safeCents = Math.max(0, Math.floor(Number(totalCents) || 0));
  if (safeItems <= 0 && safeCents <= 0) return 0;
  const effectiveUnits = Math.max(1, safeItems);
  const pointsByUnits = effectiveUnits * 1000;
  const pointsBySpend = Math.round((safeCents / 100) * 100);
  return Math.max(pointsByUnits, pointsBySpend);
}

/**
 * Calculates token amount and cost in cents for a token purchase transaction.
 */
export function calculateTokenPurchase(input: {
  packageId?: string;
  amountDollars?: number;
}): { tokensToBuy: number; costCents: number; purchaseLabel: string } | null {
  const packageId = typeof input.packageId === "string" ? input.packageId.trim() : "";
  const customDollars = Number(input.amountDollars);

  if (packageId && TOKEN_PACKAGES[packageId]) {
    const pkg = TOKEN_PACKAGES[packageId];
    return {
      tokensToBuy: pkg.tokens,
      costCents: pkg.priceCents,
      purchaseLabel: pkg.label,
    };
  }

  if (Number.isFinite(customDollars) && customDollars >= 1 && customDollars <= 5000) {
    const costCents = Math.round(customDollars * 100);
    // 200 reward points / game tokens per $1.00 spent
    const tokensToBuy = Math.round(customDollars * 200);
    return {
      tokensToBuy,
      costCents,
      purchaseLabel: `${tokensToBuy.toLocaleString()} Tokens ($${(costCents / 100).toFixed(2)})`,
    };
  }

  return null;
}

let gameTablesReady = false;

export async function ensureGameTables(queryable: { query: (sql: string, params?: any[]) => Promise<any> } = pool) {
  if (gameTablesReady) return;
  await queryable.query(`
    CREATE TABLE IF NOT EXISTS user_game_tokens (
      user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      tokens integer NOT NULL DEFAULT 0,
      seeded_from_purchases boolean NOT NULL DEFAULT false,
      updated_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);
  await queryable.query(`
    ALTER TABLE user_game_tokens ADD COLUMN IF NOT EXISTS seeded_from_purchases boolean NOT NULL DEFAULT false
  `);
  await queryable.query(`
    CREATE TABLE IF NOT EXISTS game_reward_tickets (
      id serial PRIMARY KEY,
      user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ticket_code varchar(64) NOT NULL,
      tier integer NOT NULL,
      points_cost integer NOT NULL,
      cards_count integer NOT NULL,
      order_id varchar(64) NOT NULL,
      delivery_content text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);
  gameTablesReady = true;
}

export async function ensureUserGameTokensInitialized(
  userId: number,
  queryable: { query: (sql: string, params?: any[]) => Promise<any> } = pool,
): Promise<{ tokens: number; purchasedCardsCount: number }> {
  await ensureGameTables(queryable);
  const purchasedCardsRes = await queryable.query(
    `SELECT COUNT(*)::int AS count FROM cards WHERE user_id = $1 AND is_sold = true AND price > 0`,
    [userId],
  );
  const purchasedCardsCount = Number(purchasedCardsRes.rows[0]?.count ?? 0);
  const initialPointsFromCards = purchasedCardsCount * 1000;

  await queryable.query(
    `INSERT INTO user_game_tokens (user_id, tokens, seeded_from_purchases)
     VALUES ($1, $2, true)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, initialPointsFromCards],
  );

  await queryable.query(
    `UPDATE user_game_tokens
     SET tokens = $2, seeded_from_purchases = true, updated_at = NOW()
     WHERE user_id = $1 AND seeded_from_purchases = false`,
    [userId, initialPointsFromCards],
  );

  const tokenRow = await queryable.query(
    `SELECT tokens FROM user_game_tokens WHERE user_id = $1`,
    [userId],
  );
  return {
    tokens: Number(tokenRow.rows[0]?.tokens ?? 0),
    purchasedCardsCount,
  };
}

export async function awardGameTokens(
  userId: number,
  tokensToAdd: number,
  baselineFloor = 0,
  queryable: { query: (sql: string, params?: any[]) => Promise<any> } = pool,
): Promise<number> {
  await ensureUserGameTokensInitialized(userId, queryable);
  const safeAdd = Math.max(0, Math.floor(Number(tokensToAdd) || 0));
  const safeFloor = Math.max(0, Math.floor(Number(baselineFloor) || 0));
  if (safeAdd <= 0) {
    const current = await queryable.query(
      `SELECT tokens FROM user_game_tokens WHERE user_id = $1`,
      [userId],
    );
    return Number(current.rows[0]?.tokens ?? 0);
  }

  const res = await queryable.query(
    `INSERT INTO user_game_tokens (user_id, tokens, seeded_from_purchases, updated_at)
     VALUES ($1, ($2::integer + $3::integer), true, NOW())
     ON CONFLICT (user_id) DO UPDATE
     SET tokens = GREATEST(user_game_tokens.tokens, $3::integer) + $2::integer,
         seeded_from_purchases = true,
         updated_at = NOW()
     RETURNING tokens`,
    [userId, safeAdd, safeFloor],
  );
  return Number(res.rows[0]?.tokens ?? 0);
}

export async function getUserGameTokens(
  userId: number,
  queryable: { query: (sql: string, params?: any[]) => Promise<any> } = pool,
): Promise<number> {
  const { tokens } = await ensureUserGameTokensInitialized(userId, queryable);
  return tokens;
}
