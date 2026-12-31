# NexusCC — Unit Testing & CI/CD Pipeline Documentation

## 1. Overview

This document describes the automated unit test suite and CI/CD pipeline architecture for the **NexusCC** codebase. All tests run using Node's native test runner via `tsx --test` with in-memory database isolation (`PGLITE_IN_MEMORY=true`), requiring zero external infrastructure to execute locally or in CI.

### Quick Commands

```bash
# Run the complete unit test suite across server, shared, and client modules
npm test

# Run security and encryption tests only
npm run test:security

# Run Telegram drop & referral policy tests
npm run test:telegram-drops
npm run test:telegram-rewards

# Run static TypeScript type checking
npm run lint

# Build production client, server, and standalone Telegram bot bundles
npm run build
npm run build:bot
```

---

## 2. Unit Test Suite Breakdown & Test Case Explanations

### 2.1 Reward Points & Game Token Module (`server/game-tokens.test.ts`)
Covers `server/game-tokens.ts` — the core module governing reward tier thresholds, automatic checkout point calculation, token package pricing, and database token balances.

- **`GAME_REWARD_TIERS defines valid progressive thresholds and card counts`**:
  Verifies that Tier 1 (6,000 pts / 1 card), Tier 2 (12,000 pts / 3 cards), and Tier 3 (28,000 pts / 5 cards) maintain their required threshold invariants.
- **`calculateShopRewardPoints returns 0 when both itemsCount and totalCents are zero or negative`**:
  Tests edge cases where empty carts, negative numbers, or `NaN` values are passed, ensuring zero points are awarded.
- **`calculateShopRewardPoints enforces 1,000 points minimum per purchased unit`**:
  Verifies that low-dollar purchases (e.g., 1 item at $5.00 or 3 items at $12.00) still award the guaranteed floor of `1,000 points × itemsCount`.
- **`calculateShopRewardPoints scales with dollar spend when spend exceeds unit floor`**:
  Verifies that high-value purchases (e.g., 1 item at $45.00) scale proportionally at 100 points per $1.00 spent (`4,500 points`).
- **`calculateTokenPurchase resolves predefined token packages accurately`**:
  Tests lookup of predefined packages (`pkg_1000` through `pkg_28000`), including whitespace trimming on `packageId`.
- **`calculateTokenPurchase computes custom dollar token purchases at 200 tokens per dollar`**:
  Tests custom dollar amounts at the minimum boundary ($1.00 = 200 tokens), fractional amounts ($12.50 = 2,500 tokens), and maximum boundary ($5,000.00 = 1,000,000 tokens).
- **`calculateTokenPurchase rejects out-of-range or malformed inputs`**:
  Ensures amounts below $1.00, above $5,000.00, `NaN`, `Infinity`, or unknown package IDs safely return `null`.
- **`ensureUserGameTokensInitialized and awardGameTokens seed and increment balances via queryable`**:
  Uses an injected mock `queryable` database client to verify that historical card purchases seed `purchasedCardsCount × 1,000` initial points, positive awards increment the balance atomically, and zero-value awards leave the balance untouched.

---

### 2.2 Crypto Payment & Webhook Verification (`server/nowpayments.test.ts`)
Covers `server/nowpayments.ts` — NOWPayments status normalization, HMAC-SHA512 IPN webhook authentication, and sandbox fallback behavior.

- **`mapNowPaymentsStatus maps all NOWPayments states to internal statuses`**:
  Verifies case-insensitive mapping of `finished`/`confirmed`/`sending` to `completed`, `partially_paid` to `underpaid`, `failed`/`refunded` to `failed`, `expired` to `expired`, and `waiting` or unknown states to `pending`.
- **`verifyNowPaymentsWebhook validates HMAC-SHA512 over sorted JSON keys`**:
  Verifies that webhook payloads with unsorted keys are canonicalized alphabetically before computing the HMAC-SHA512 digest, and confirms that tampered amounts, wrong signatures, length-mismatched signatures, or missing `NOWPAYMENTS_IPN_SECRET` are rejected using constant-time comparison (`timingSafeEqual`).
- **`NOWPayments sandbox fallback functions when NOWPAYMENTS_API_KEY is unset`**:
  Verifies deterministic sandbox invoice creation, currency fallback lists (`DEFAULT_CRYPTO_CURRENCIES`), and payment status polling when running without live API credentials.

---

### 2.3 Authentication, Password Security & Payment Gateway Config (`server/auth-security.test.ts`)
Covers `server/auth.ts` and `server/authorize-net.ts`.

- **`hashPassword and comparePassword verify valid passwords and reject mismatches`**:
  Verifies that `scrypt` password hashing generates unique random 16-byte salts per call (`hash1 !== hash2`), validates correct passwords, and rejects wrong passwords.
- **`comparePassword handles malformed or empty stored hashes safely`**:
  Ensures legacy or corrupted password strings (empty string, missing `.` separator, or mismatched hex buffer lengths) return `false` without throwing unhandled exceptions.
- **`toPublicUser strips password and loginCode while preserving safe fields`**:
  Confirms that sensitive authentication fields (`password`, `loginCode`) are removed before serializing user objects to API responses.
- **`getAuthorizeNetConfig and getAuthorizeNetClientConfig validate environment and redact transactionKey`**:
  Tests sandbox vs. production endpoint resolution, verifies that `transactionKey` is never exposed in `getAuthorizeNetClientConfig()`, and ensures `null` is returned when credentials are missing or `AUTHORIZE_NET_ENVIRONMENT` is invalid.

---

### 2.4 Data Encryption & Envelope Integrity (`server/data-encryption.test.ts`)
Covers `server/data-encryption.ts` — AES-256-GCM authenticated encryption for backups and sensitive exports.

- **`encrypts and decrypts text with authenticated encryption`**:
  Verifies round-trip UTF-8 encryption and base64 envelope encoding.
- **`encrypts and decrypts binary data`**:
  Verifies binary buffer encryption, `isEncryptedBuffer` header detection (`beastcc-enc-v1`), and byte-exact decryption.
- **`rejects tampered encrypted data, truncated envelopes, and unencrypted buffers`**:
  Flips a bit in the ciphertext/auth-tag to confirm GCM authentication tag verification throws on tampering, and checks error handling on truncated or unencrypted buffers.
- **`enforces minimum encryption key length and produces stable 16-char fingerprint`**:
  Confirms weak/short `APP_ENCRYPTION_KEY` values (< 16 characters) are rejected and `encryptionKeyFingerprint()` returns a deterministic 16-hex-character SHA-256 prefix.

---

### 2.5 Telegram Vouch Image Validation (`server/vouches-validation.test.ts`)
Covers `server/vouches.ts` — magic-byte verification and size enforcement for user-submitted Telegram vouch screenshots.

- **`vouches constants define expected reward and token TTL`**:
  Confirms `VOUCH_REWARD_CENTS` (50 cents) and `VOUCH_TOKEN_TTL_MS` (15 minutes).
- **`hashImageBuffer accepts valid PNG, JPEG, and WEBP image buffers`**:
  Tests binary magic-byte headers for PNG (`89 50 4E 47...`), JPEG (`FF D8 FF...`), and WEBP (`RIFF....WEBP`) and verifies deterministic 64-character SHA-256 hashing.
- **`hashImageBuffer rejects empty, oversized, or non-image buffers with VouchError`**:
  Ensures 0-byte buffers, non-image payloads (e.g. `%PDF-1.7`), and buffers exceeding `4 MB` throw a typed `VouchError` with `code === "INVALID_IMAGE"`.
- **`getTelegramBotUrl normalizes configured bot username`**:
  Verifies that leading `@` symbols in `TELEGRAM_BOT_USERNAME` are stripped when constructing `https://t.me/<bot>` links.

---

### 2.6 Telegram Drops, Channel Membership & Referral Rewards (`server/license-*.test.ts`, `server/telegram-*.test.ts`)
- **`server/license-key-file.test.ts`**:
  Tests multi-line license key parsing, 1,000-Unicode-character drop limits, and automatic rejection of lines resembling PAN/CVV payment card numbers.
- **`server/license-claim-policy.test.ts`**:
  Tests 24-hour claim window slot calculation (`remainingClaimSlots`), active suspension blocking, exact suspension expiry boundary (`suspendedUntil === now`), and required Telegram display name checks.
- **`server/telegram-channel-policy.test.ts`**:
  Tests Telegram chat member statuses (`creator`, `administrator`, `member`, `restricted` with `is_member`, `left`, `kicked`).
- **`server/telegram-name-policy.test.ts`**:
  Tests case-insensitive matching of `AnonymousRoad.cc` across `firstName` and `lastName`, including `null`/`undefined` handling.
- **`server/telegram-referral-rewards.test.ts`**:
  Tests idempotent $1.00 (`100 cents`) referral start bonus payouts and duplicate-payout prevention.

---

### 2.7 Shared Zod Schemas, API Contracts & Order Export (`shared/schema-routes.test.ts`, `server/order-export.test.ts`, `client/src/lib/utils-and-csv.test.ts`)
- **`shared/schema-routes.test.ts`**:
  Tests `buildUrl` path parameter substitution, `insertUserSchema`, `api.auth.register.input` (12+ char password & `agreedToTerms: true`), marketplace entity schemas (`products`, `variants`, `cards`, `announcements`, `supportTickets`), and game input schemas (`mines`, `plinko`, `orders`).
- **`server/order-export.test.ts` & `client/src/lib/utils-and-csv.test.ts`**:
  Tests plain-text and CSV order export formatting, RFC-4180 CSV quote/comma escaping, `Card` / `ACH` / `Log` category detection, paid vs. unpaid status amount calculation, `safeDate`/`formatDate`/`formatDateTime`/`formatTime` resilience against invalid dates, and Tailwind class merging (`cn`).

---

## 3. CI/CD Pipeline Architecture & Benefits

### 3.1 Pipeline Configuration Files
1. **GitHub Actions**: `.github/workflows/ci-cd.yml`
2. **GitLab CI**: `.gitlab-ci.yml`

### 3.2 Pipeline Stages
1. **Stage 1 — Static Analysis & Typecheck (`lint-and-typecheck` / `validate`)**:
   - Installs locked dependencies via `npm ci` with npm cache enabled.
   - Executes `npm run lint` (`tsc --noEmit`) across `client/src`, `server`, `shared`, and `api` to catch type mismatches, missing imports, or broken interfaces before any tests or builds run.
2. **Stage 2 — Unit & Security Test Suite (`unit-tests` / `test`)**:
   - Runs in an isolated environment (`NODE_ENV=test`, `PGLITE_IN_MEMORY=true`) so tests never contend over filesystem database locks.
   - Executes `npm test`, `npm run test:security`, `npm run test:telegram-drops`, and `npm run test:telegram-rewards`.
3. **Stage 3 — Production Build Verification (`build` / `build_production`)**:
   - Runs `npm run build` (compiling the Vite React frontend into `dist/public` and bundling the Express server into `dist/index.cjs` via `esbuild`).
   - Runs `npm run build:bot` (bundling the standalone Telegram bot into `dist/bot.mjs`).
   - Uploads the `dist/` directory as a versioned build artifact retained for 7 days.
4. **Stage 4 — Automated Deployment (`deploy` / `deploy_production`)**:
   - Triggered only on pushes to `main` or `master` after all validation, testing, and build stages succeed.
   - Downloads the verified build artifacts and supports automated deployment to **Vercel** (when `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` secrets are configured) and/or **Railway / Custom Webhook** (when `DEPLOY_WEBHOOK_URL` secret is configured).

### 3.3 Key Benefits
- **Regression Prevention**: Payment calculations, reward point thresholds, cryptographic envelopes, and webhook signature checks are verified on every push and pull request.
- **Zero External Test Dependencies**: By using in-memory PGlite and injectable query interfaces in test mode, the entire test suite runs in seconds without requiring an external PostgreSQL container.
- **Fast Feedback & Concurrency Control**: Concurrency groups automatically cancel superseded workflow runs on rapid branch pushes, and npm dependency caching minimizes CI runtime.
- **Artifact Integrity**: The exact `dist/` bundle verified in the build stage is promoted to the deployment stage.
