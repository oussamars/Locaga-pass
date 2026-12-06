# LOCAGA Pass

Mobile-first digital guest concierge and revenue platform for LOCAGA properties (Agadir). Guests scan an in-apartment QR code to open a property guide and request services. LOCAGA manages everything from an admin dashboard, and partner merchants redeem guest coupons that generate commissions.

> **MVP / demo build.** All data is demonstration data. No real payments or reservations.

Docs: [PRD](PRD.md) · [Architecture](ARCHITECTURE.md) · [Design](DESIGN.md) · [Tasks](TASKS.md) · [Testing](TESTING.md)

## Requirements
- Node 24 (`nvm use`), npm
- Docker (or Colima) for the local Supabase stack

## Setup
```bash
nvm use
npm install
npx playwright install chromium webkit   # once, for E2E tests
cp .env.example .env.local               # fill values (see below)
npm run db:start                         # local Supabase (Postgres, Auth, Storage)
npm run db:status                        # prints local URL + keys for .env.local
npm run dev                              # http://localhost:3000
```

## Scripts
| Script | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run check` | Lint + typecheck + tests + production build |
| `npm test` | Unit/integration tests (Vitest) |
| `npm run test:e2e` | E2E tests (Playwright; builds and starts the app) |
| `E2E_BASE_URL=https://… npm run test:e2e` | Smoke test against a deployed URL |
| `npm run db:start` / `db:stop` / `db:status` | Local Supabase stack |

## Deployment
Step-by-step guide: [docs/DEPLOYMENT_SETUP.md](docs/DEPLOYMENT_SETUP.md). Vercel (Git integration with this repo) + Supabase cloud project. Set the variables from `.env.example` in Vercel project settings. `DATABASE_URL` must use the Supabase **transaction pooler** connection string.

## Demo
Demo accounts, reset procedure and the demo script will be documented here in M8.
