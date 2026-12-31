# ComicsCC

A full-stack digital marketplace, order management, and customer support platform built with React, TypeScript, Express, and PostgreSQL (Drizzle ORM with embedded PGlite fallback).

---

## Project Description

**ComicsCC** provides a responsive storefront and account management portal designed for digital card and log inventory, automated order delivery, cryptocurrency/balance deposits, interactive games, and real-time support ticketing.

### Key Capabilities
- **Marketplace & Inventory**: Browse categorized card and log listings with variant pricing, live stock indicators, and instant order fulfillment.
- **Authentication & Security**: Session and signed-token authentication (`scrypt` password hashing, rate-limited endpoints, CAPTCHA verification, and reseller verification workflows).
- **Wallet & Deposits**: Balance management, promo/redeem codes, and cryptocurrency deposit tracking.
- **Support Chat & Ticketing**: Built-in slide-in **Support Chat** panel and dedicated support center allowing users to submit order-linked or general inquiries directly to support staff and track staff replies.
- **Admin & Worker Dashboards**: Role-based management consoles for inventory, announcements, user verification approvals, and support ticket resolution.
- **Telegram Bot Integration**: Optional Telegram bot integration for automated drops, notifications, and referral rewards.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Wouter (routing), TanStack Query v5, Tailwind CSS, Radix UI primitives, Lucide icons.
- **Backend**: Node.js, Express 5, Passport.js (`passport-local`), signed HMAC session fallback tokens.
- **Database**: PostgreSQL via `pg` & Drizzle ORM, with automatic zero-config fallback to embedded `@electric-sql/pglite` for local development and tests.
- **Testing**: Vitest + React Testing Library (`jsdom`) for frontend hooks and components; Node.js test runner (`tsx --test`) for backend and shared logic.

---

## Installation

### Prerequisites
- **Node.js** `>= 20.x`
- **npm** `>= 10.x`
- *(Optional)* A PostgreSQL database instance (Cloud SQL, Neon, or local Postgres). If `DATABASE_URL` is omitted, the server automatically initializes an embedded PGlite instance.

### Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd comicscc
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and populate the required values:
   ```bash
   cp .env.example .env
   ```

   Key variables in `.env`:
   | Variable | Description |
   | :--- | :--- |
   | `DATABASE_URL` | PostgreSQL connection string (leave blank to use embedded PGlite locally) |
   | `SESSION_SECRET` | Secret key used for session signing and auth tokens |
   | `NOWPAYMENTS_API_KEY` | *(Optional)* API key for crypto deposit processing |
   | `NOWPAYMENTS_IPN_SECRET` | *(Optional)* IPN webhook secret for crypto payment callbacks |
   | `STRIPE_SECRET_KEY` | *(Optional)* Stripe secret key |
   | `TELEGRAM_BOT_TOKEN` | *(Optional)* Telegram bot token for notifications and drops |

4. **Push database schema** *(when using an external PostgreSQL database)*
   ```bash
   npm run db:push
   ```

---

## Usage

### Development Server
Start the full-stack Express + Vite development server on port `3000`:
```bash
npm run dev
```
The application will be available at `http://localhost:3000`.

### Production Build
Compile both the client bundle and server bundle:
```bash
npm run build
npm run start
```

### Type Checking & Linting
Run TypeScript validation across `client`, `server`, and `shared`:
```bash
npm run lint
```

### Running Tests
The project includes unit tests for backend security/routes, shared utilities, React hooks, and core UI components:

- **Run all tests (Backend + Frontend Hooks & Components)**:
  ```bash
  npm test
  ```
- **Run frontend component unit tests (`ProductCard`, `SupportChat`, `Layout`, `VerificationBanner`, `AuthComponents`)**:
  ```bash
  npm run test:components
  ```
- **Run frontend hook unit tests (`use-auth`)**:
  ```bash
  npm run test:hooks
  ```
- **Run backend & security unit tests**:
  ```bash
  npm run test:unit
  npm run test:security
  ```

---

## Project Structure

```text
├── client/
│   ├── public/              # Static assets
│   └── src/
│       ├── components/      # Core UI components & unit tests (*.test.tsx)
│       ├── hooks/           # Custom React hooks & unit tests
│       ├── lib/             # Query client, auth token helpers, utilities
│       └── pages/           # Application route views
├── server/
│   ├── index.ts             # Express server entry point
│   ├── auth.ts              # Authentication, session, and token middleware
│   ├── routes.ts            # REST API endpoints
│   ├── storage.ts           # Database access layer
│   └── *.test.ts            # Backend unit & security tests
├── shared/
│   ├── schema.ts            # Drizzle ORM tables & Zod schemas
│   └── routes.ts            # Shared API route contracts
├── vitest.config.ts         # Vitest configuration for React hooks & components
└── vite.config.ts           # Vite bundler configuration
```

---

## Contribution Guidelines

We welcome contributions that improve stability, security, accessibility, and user experience.

1. **Branching**: Create a descriptive feature or bugfix branch from `main` (e.g., `feat/support-chat-enhancements` or `fix/mobile-card-grid`).
2. **Code Style & Type Safety**:
   - Write strict TypeScript across `client/`, `server/`, and `shared/`.
   - Share database models and Zod validation schemas through `@shared/schema` and `@shared/routes`.
   - Use Tailwind CSS utility classes for styling and ensure mobile viewports (`320px–430px`) preserve touch target sizes (`>= 44px`).
3. **Testing Requirements**:
   - Add or update unit tests (`*.test.ts` / `*.test.tsx`) for any new component, hook, or API endpoint.
   - Ensure both `npm run lint` and `npm test` pass with zero errors before opening a Pull Request.
4. **Security Practices**:
   - Never commit secrets, `.env` files, or API keys to version control.
   - Ensure all sensitive state-changing routes validate user sessions/roles server-side.
5. **Pull Requests**:
   - Provide a clear summary of changes, motivation, and test verification steps in your Pull Request description.
