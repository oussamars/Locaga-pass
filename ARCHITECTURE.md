# Architecture — LOCAGA Pass

## Overview
Modular monolith: one Next.js app with three route areas sharing one Postgres database.

```
Guest phone ──► /p/[slug]/…        (public, FR/EN)       ┐
Admin laptop ─► /admin/…           (role: admin)          ├─► Server Components / Server Actions / Route Handlers
                                                          ┘          │
                                                                     ▼
                                              src/server/* (authz + business rules, "server-only")
                                                                     │  Drizzle (SQL, transactions)
                                                                     ▼
                                     Supabase: Postgres · Auth (identity) · Storage (images)
```

## Stack (versions pinned in package.json, checked 2026-12-06)
| Concern | Choice |
|---|---|
| Runtime | Node 24 LTS |
| Framework | Next.js 16.5 (App Router, Turbopack), React 19.3, TypeScript strict |
| Styling | Tailwind CSS 4.3, shadcn/ui (added in M1) |
| DB / Auth / Files | Supabase Postgres 17, Supabase Auth via `@supabase/ssr`, Supabase Storage |
| Data access | Drizzle ORM 0.45 + drizzle-kit 0.31, `postgres` (postgres.js) 3.4 — v4 is newer but Drizzle is documented against v3 |
| Validation | Zod 4 |
| i18n | next-intl, cookie-based locale (M3) |
| QR | `qrcode` (M5) |
| Charts | Recharts via shadcn charts (M6) |
| Tests | Vitest 5 (unit/integration, Node env), Playwright 1.65 (E2E, iPhone/Pixel/desktop) |
| CI / Hosting | GitHub Actions, Vercel, Supabase cloud |

## Decisions (ADR log)
- **ADR-001 Modular monolith.** One deployable; modules by domain in `src/server/*`. Microservices would add ops cost with no benefit at this scale.
- **ADR-002 Drizzle over supabase-js + RLS.** All DB access is server-side via Drizzle: typed SQL, real transactions (atomic status changes), easy integration tests. Authorization lives in one layer (`requireRole` + org/partner filters). RLS is enabled with **no policies** on all app tables, so Supabase's auto-generated REST API denies everything to browser keys (defense in depth).
- **ADR-003 Money as integers.** MAD centimes (`*_minor` int columns), rates in basis points (1000 bps = 10%), half-up rounding in one pure module `src/lib/money.ts`.
- **ADR-004 Cache Components off.** Next 16.5 enables Cache Components by default, which requires every cookie/DB read to sit behind Suspense or `use cache`. Almost every route here is request-time (auth, locale cookie, live data), so we use the previous, fully supported model. Revisit before the next Next.js major, where it becomes mandatory.
- **ADR-005 Permanent QR ≠ authentication.** Property QR shows only non-sensitive info (guide, Wi-Fi, catalogue). Door/lockbox codes are not stored. Anything guest-specific in future needs a separate per-stay credential.
- **ADR-007 Partner/affiliate system postponed (Day 2).** No partner tables, roles, routes or coupon logic in the MVP. Providers (LOCAGA Cars, AgadirVisit, drivers) are catalogue entries managed by LOCAGA staff. Extension point once a model is approved: a separate `partners` module and tables referencing `organizations`/`services`, without changing the request lifecycle. The removed prototype is archived in Git (TASKS M2.1).
- **ADR-006 Rate limiting in Postgres.** Serverless instances don't share memory; a small `rate_limits` table keyed by salted IP hash avoids adding Redis.

## Implementation notes (M2)
> ⚠️ Pending M2.1: the code still contains the postponed partner/coupon/stay prototype (tables, `partner` role, `/partner`, `src/server/coupons.ts`). These notes describe the target after cleanup.
- **Migrations:** edit `src/db/schema.ts` → `npm run db:generate` → SQL lands in `supabase/migrations/` (Supabase timestamp naming). Apply locally with `npm run db:reset`; to the cloud with `npx supabase db push` (after `supabase link`).
- **DB client:** `src/db/client.ts`, postgres.js with `prepare: false` (required by Supabase's transaction pooler on Vercel).
- **Auth flow:** `/login` server action → `supabase.auth.signInWithPassword` (cookies via `@supabase/ssr`) → profile lookup in our DB → redirect by role. `src/proxy.ts` refreshes sessions on `/admin`, `/partner`, `/login` only. Pages call `requireRole()`, actions call `requireRoleForAction()`; identity comes from `getClaims()` (verified JWT), role/org/partner from the `profiles` table.
- **Codes:** `src/lib/codes.ts` — crypto-random, no look-alike characters (QR slugs, request references).
- **Seed:** `scripts/seed.ts` + `scripts/seed-data.ts`; fixed QR slugs so printed cards survive reseeds; refuses non-local databases unless `SEED_ALLOW_REMOTE=1` + `SEED_DEMO_PASSWORD`.

## Data model (summary — authoritative schema: `src/db/schema.ts`)
All tenant tables carry `organization_id`.
- `organizations`, `profiles` (user ↔ org, role `admin`; a `staff` role can be added later)
- `properties` (random `public_slug`, status `draft|published|archived`, i18n welcome + guide JSONB, Wi-Fi, times, support WhatsApp)
- `services` (category `car_rental|activity|transfer|home_service`, i18n text, `price_from_minor`, `price_unit`, status)
- `service_requests` (+ `request_status_events`): `new → confirmed|rejected|cancelled`, `confirmed → completed|cancelled`; final amount required to complete
- `analytics_events` (no PII), `rate_limits`

## Authorization matrix
| Actor | Can |
|---|---|
| Anonymous | Read published property by slug + published services; submit request (rate-limited); send analytics event |
| admin | Everything within own organization |

## Environments & secrets
See `.env.example`. `NEXT_PUBLIC_*` values are public by design; `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `RATE_LIMIT_SALT` are server-only and set in Vercel project settings. Local dev uses the Supabase CLI stack (Docker).

## Future extension points (not built)
PMS/OTA integrations via an `integrations` module, per-property catalogues, staff role, payments, multi-tenant onboarding (organization_id already present everywhere).
