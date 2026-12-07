# LOCAGA Pass

Mobile-first digital guest concierge and revenue platform for LOCAGA properties (Agadir). Guests scan an in-apartment QR code to open a property guide and request services (cars, excursions, transfers, home services). LOCAGA staff manage the catalogue, process requests and track sales from an admin dashboard.

> **MVP / demo build.** All data is demonstration data. No real payments or reservations.

**Production:** https://locaga-pass.vercel.app · Docs: [PRD](PRD.md) · [Architecture](ARCHITECTURE.md) · [Design](DESIGN.md) · [Tasks](TASKS.md) · [Testing](TESTING.md) · [Deployment](docs/DEPLOYMENT_SETUP.md) · [Demo guide](docs/DEMO_GUIDE.md) · [Production checklist](docs/PRODUCTION_CHECKLIST.md)

---

## Demo and production

| Guide | What it's for |
|---|---|
| [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | Preparing and running the founders' demo: timeline, reset commands, the 12-minute script, likely questions, real-device checklist, fallback plan |
| [docs/PRODUCTION_CHECKLIST.md](docs/PRODUCTION_CHECKLIST.md) | Everything to do before **real guests** use the app: LOCAGA decisions, legal (law 09-08), hosting, security, content, staff |
| [docs/DEPLOYMENT_SETUP.md](docs/DEPLOYMENT_SETUP.md) | How the Vercel + Supabase deployment was set up (Parts A–E) |

Quick links: guest page https://locaga-pass.vercel.app/p/k7m2q9xdpa · admin https://locaga-pass.vercel.app/login (`admin@locaga.demo`; local password `LocagaDemo-2026`, production password from Part D2).

---

## Development

### Requirements
- Node 24 (`nvm use`), npm
- Docker (or Colima) for the local Supabase stack

### Setup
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
Local admin: `admin@locaga.demo` / `LocagaDemo-2026`. Guest pages: `/p/k7m2q9xdpa`, `/p/t4hz8n3wve`.

### Scripts
| Script | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run check` | Lint + typecheck + unit/integration tests + production build |
| `npm test` | Unit/integration tests (Vitest; integration needs the local stack) |
| `npm run test:e2e` | E2E tests (Playwright; builds and starts the app, uses the local stack) |
| `npm run test:prod` | Smoke + guest + accessibility E2E against production (read-mostly; skips DB/admin tests) |
| `npm run demo:video` | Record the backup demo videos (needs `DEMO_ADMIN_PASSWORD`) |
| `npm run db:start` / `db:stop` / `db:status` | Local Supabase stack |
| `npm run db:reset` | Recreate local DB from migrations + demo seed |
| `npm run db:seed` | Re-load demo data only (idempotent; refuses remote DBs without explicit flags) |
| `npm run db:generate` | Generate a migration after editing `src/db/schema.ts` |

### Deployment
Step-by-step guide: [docs/DEPLOYMENT_SETUP.md](docs/DEPLOYMENT_SETUP.md) (Vercel + Supabase; cloud migrations with `npx supabase db push --remote`).
