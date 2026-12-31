import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import * as schema from "../shared/schema.js";
import fs from "fs";
import path from "path";

const { Pool } = pg;

const configuredDatabaseUrl =
  process.env.DATABASE_TRANSACTION_POOLER_URL ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL;

function useSupabaseTransactionPooler(connectionString: string): string {
  let parsed: URL;
  try {
    parsed = new URL(connectionString);
  } catch {
    return connectionString;
  }
  const isSupabaseSessionPooler =
    parsed.hostname.endsWith(".pooler.supabase.com") && parsed.port === "5432";

  if (isSupabaseSessionPooler) {
    parsed.port = "6543";
    console.info("[db] Supabase transaction pooler enabled");
  }

  return parsed.toString();
}

const databaseUrl = configuredDatabaseUrl
  ? useSupabaseTransactionPooler(configuredDatabaseUrl)
  : undefined;

export function assertDatabaseConfigured() {
  if (databaseUrl || process.env.PGHOST) {
    return;
  }
  console.info("[db] Running with embedded PGlite storage (zero-configuration local database)");
}

const usesSupabaseHost = Boolean(databaseUrl && /(?:supabase\.co|pooler\.supabase\.com)/i.test(databaseUrl));

let pool: any;
let db: any;

if (databaseUrl || process.env.PGHOST) {
  pool = new Pool({
    connectionString: databaseUrl,
    ...(usesSupabaseHost ? { ssl: { rejectUnauthorized: false } } : {}),
    max: 10,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 10_000,
  });
  db = drizzlePg(pool, { schema });
} else if (process.env.NODE_ENV === "test") {
  // Lightweight no-op pool/db stub for unit tests that import modules referencing db/pool
  pool = {
    query: async () => ({ rows: [], rowCount: 0 }),
    connect: async () => ({
      query: async () => ({ rows: [], rowCount: 0 }),
      release: () => {},
    }),
    end: async () => {},
    on: () => {},
    totalCount: 0,
    idleCount: 0,
    waitingCount: 0,
  };
  db = {};
} else {
  let dbPath = "";
  let pglite: PGlite = null as any;
  let currentDb: any;

  const removeDirQuietly = (targetPath: string) => {
    try {
      if (targetPath && fs.existsSync(targetPath)) {
        fs.rmSync(targetPath, { recursive: true, force: true });
      }
    } catch {
      // Ignore cleanup errors
    }
  };

  const cleanupStaleFallbackDirs = (dataDir: string, keepPath: string) => {
    try {
      for (const entry of fs.readdirSync(dataDir)) {
        if (entry.startsWith("nexus_pg_")) {
          const full = path.join(dataDir, entry);
          if (full !== keepPath) {
            removeDirQuietly(full);
          }
        }
      }
    } catch {
      // Ignore directory listing errors
    }
  };

  const initDatabaseInstance = async () => {
    const dataDir = path.resolve(process.cwd(), ".data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    dbPath = path.join(dataDir, "nexus_pg");
    cleanupStaleFallbackDirs(dataDir, dbPath);

    // If a snapshot/cleanup removed files inside nexus_pg leaving an incomplete directory,
    // wipe it before PGlite attempts to open it so startup succeeds cleanly on the first try.
    if (fs.existsSync(dbPath)) {
      const pgVersionFile = path.join(dbPath, "PG_VERSION");
      const pgControlFile = path.join(dbPath, "global", "pg_control");
      if (!fs.existsSync(pgVersionFile) || !fs.existsSync(pgControlFile)) {
        console.warn("[db] Incomplete PGlite data directory detected; recreating cleanly");
        removeDirQuietly(dbPath);
      } else {
        const stalePidFile = path.join(dbPath, "postmaster.pid");
        if (fs.existsSync(stalePidFile)) {
          removeDirQuietly(stalePidFile);
        }
      }
    }

    try {
      pglite = new PGlite(dbPath);
      await pglite.waitReady;
    } catch (err: any) {
      console.warn("[db] PGlite disk initialization/startup failed, recreating clean storage:", err?.message || err);
      removeDirQuietly(dbPath);

      try {
        pglite = new PGlite(dbPath);
        await pglite.waitReady;
      } catch (innerErr: any) {
        console.warn("[db] Fresh disk path fallback failed, using pure in-memory PGlite instance:", innerErr?.message || innerErr);
        dbPath = "";
        pglite = new PGlite();
        await pglite.waitReady;
      }
    }
  };

  const migrationFiles = [
    "supabase/migrations/20260831213000_initial_marketplace_schema.sql",
    "supabase/migrations/20260901000000_telegram_referral_credits.sql",
    "supabase/migrations/20260916090000_card_base_refundability.sql",
    "supabase/migrations/20260916100000_card_base_ownership.sql",
    "supabase/migrations/20260916110000_card_base_valid_rate.sql",
    "supabase/migrations/20261015080000_card_base_creator.sql",
    "migrations/20261015_card_base_seller_name.sql",
  ];

  const applyMigrationsAndVerify = async (instance: PGlite, forceMigrations = false) => {
    const markerPath = dbPath ? path.join(dbPath, ".migrations_v1_applied") : "";
    if (forceMigrations || !markerPath || !fs.existsSync(markerPath)) {
      for (const relPath of migrationFiles) {
        const fullPath = path.resolve(process.cwd(), relPath);
        if (fs.existsSync(fullPath)) {
          const sqlContent = fs.readFileSync(fullPath, "utf-8");
          await instance.exec(sqlContent);
        }
      }
      await instance.exec(`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at timestamp;
        CREATE TABLE IF NOT EXISTS "session" (
          "sid" varchar NOT NULL PRIMARY KEY,
          "sess" json NOT NULL,
          "expire" timestamp(6) NOT NULL
        );
      `);
      if (markerPath) {
        try {
          fs.writeFileSync(markerPath, new Date().toISOString(), "utf-8");
        } catch {
          // Ignore write error
        }
      }
    }

    // Verify core and Telegram drop relations can be opened without OID corruption
    await instance.exec(`
      CREATE TABLE IF NOT EXISTS telegram_license_drops (
        id BIGSERIAL PRIMARY KEY,
        license_key TEXT NOT NULL UNIQUE,
        created_by INTEGER REFERENCES users(id),
        created_by_chat_id TEXT,
        claimed_by INTEGER REFERENCES users(id),
        claimed_chat_id TEXT,
        claimed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE telegram_license_drops ADD COLUMN IF NOT EXISTS created_by_chat_id TEXT;
      ALTER TABLE telegram_license_drops ADD COLUMN IF NOT EXISTS claimed_chat_id TEXT;
      ALTER TABLE telegram_license_drops ALTER COLUMN created_by DROP NOT NULL;
      CREATE INDEX IF NOT EXISTS telegram_license_drops_available_idx
        ON telegram_license_drops (id) WHERE claimed_by IS NULL;
      SELECT COUNT(*)::int FROM telegram_license_drops;
    `);
  };

  const recreateDatabase = async () => {
    console.warn("[db] Corrupted PGlite relation/catalog or WASM abort detected, recreating database...");
    try {
      if (typeof pglite !== "undefined" && pglite && typeof pglite.close === "function") {
        await pglite.close().catch(() => {});
      }
    } catch {
      // Ignore close error
    }
    await initDatabaseInstance();
    if (pglite) {
      currentDb = drizzlePglite(pglite, { schema });
      await applyMigrationsAndVerify(pglite, true);
    }
  };

  const initPromise = (async () => {
    try {
      await initDatabaseInstance();
      currentDb = drizzlePglite(pglite, { schema });
      await applyMigrationsAndVerify(pglite, false);
      console.info("[db] Embedded PGlite migrations initialized successfully");
    } catch (err) {
      console.warn("[db] PGlite startup verification failed, attempting recovery:", err instanceof Error ? err.message : err);
      try {
        await recreateDatabase();
        console.info("[db] Embedded PGlite recovered and initialized successfully");
      } catch (fatalErr) {
        console.error("[db] Error initializing PGlite schema after recovery:", fatalErr);
      }
    }
  })();

  db = new Proxy({} as any, {
    get(_target, prop) {
      if (!currentDb) {
        // Return a dummy or proxy function if accessed before initPromise resolves
        return (..._args: any[]) => {
          throw new Error("Database is still initializing. Please wait a moment.");
        };
      }
      const value = (currentDb as any)[prop];
      return typeof value === "function" ? value.bind(currentDb) : value;
    },
  });

  let queryQueue: Promise<any> = Promise.resolve();
  const enqueueQuery = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = queryQueue.then(fn, fn);
    queryQueue = next.catch(() => {});
    return next;
  };

  // Create compatible pool interface for connect-pg-simple and raw queries
  pool = {
    query: async (queryTextOrConfig: any, valuesOrCb?: any, maybeCb?: any) => {
      await initPromise;
      let text = typeof queryTextOrConfig === "string" ? queryTextOrConfig : queryTextOrConfig.text;
      let values = Array.isArray(valuesOrCb)
        ? valuesOrCb
        : typeof queryTextOrConfig === "object" && Array.isArray(queryTextOrConfig.values)
        ? queryTextOrConfig.values
        : [];
      let cb = typeof valuesOrCb === "function" ? valuesOrCb : maybeCb;

      const executeOnce = async () => {
        const trimmed = String(text ?? "").trim().replace(/;+\s*$/, "");
        const isMultiStatement = values.length === 0 && trimmed.includes(";");
        return isMultiStatement
          ? ((await pglite.exec(text))?.at(-1) ?? { rows: [], rowCount: 0 })
          : await pglite.query(text, values);
      };

      try {
        const res = await enqueueQuery(async () => {
          try {
            return await executeOnce();
          } catch (err: any) {
            if (/could not open relation with OID/i.test(String(err?.message ?? ""))) {
              await recreateDatabase();
              return await executeOnce();
            }
            throw err;
          }
        });
        if (cb) cb(null, res);
        return res;
      } catch (err) {
        if (cb) {
          cb(err);
          return null;
        }
        throw err;
      }
    },
    connect: async () => {
      await initPromise;
      return {
        query: async (queryText: string, params?: any[]) => {
          return enqueueQuery(() => pglite.query(queryText, params));
        },
        release: () => {},
      };
    },
    end: async () => {
      await pglite?.close?.();
    },
    on: () => {},
    totalCount: 1,
    idleCount: 1,
    waitingCount: 0,
  };
}

export { pool, db };
