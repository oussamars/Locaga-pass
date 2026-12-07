# LOCAGA Pass

Mobile-first digital guest concierge and revenue platform for LOCAGA properties (Agadir). Guests scan an in-apartment QR code to open a property guide and request services. LOCAGA staff manage the catalogue, process requests and track sales from an admin dashboard.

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
npm run db:reset                         # apply migrations + load demo data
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
| `npm run db:reset` | Recreate local DB from migrations + demo seed |
| `npm run db:seed` | Re-load demo data only (idempotent) |
| `npm run db:generate` | Generate a migration after editing `src/db/schema.ts` |

## Deployment
Step-by-step guide: [docs/DEPLOYMENT_SETUP.md](docs/DEPLOYMENT_SETUP.md). Vercel (Git integration with this repo) + Supabase cloud project. Set the variables from `.env.example` in Vercel project settings. `DATABASE_URL` must use the Supabase **transaction pooler** connection string.

## Demo data (local)
After `npm run db:reset` — password `LocagaDemo-2026` (local only; set `SEED_DEMO_PASSWORD` elsewhere):

| Account | Role | Lands on |
|---|---|---|
| admin@locaga.demo | LOCAGA admin | `/admin` |

Guest pages: `/p/k7m2q9xdpa` (Océan), `/p/t4hz8n3wve` (Terrasse), `/p/f9r2c6jmub` (draft → 404). Language: FR/EN switch in the header (defaults to the phone's language).

Try the request flow: open a service on a guest page → fill the form → "Envoyer" → you land on the status page with a reference. Then sign in at `/login` → **Requests** → open it → Confirm → Complete with a final amount → the guest's status page shows "Terminée".

Manage the catalogue: `/admin/properties` (create → publish → **Print welcome card**) and `/admin/services`. Photos uploaded locally go to the local Supabase Storage (`npm run db:reset` also recreates the bucket).

Analytics: `/admin/analytics` (7 / 30 / 90 days). The seed includes a deterministic 60-day demo history, so charts are meaningful right after `npm run db:reset`.

The full demo script is added in M8.
