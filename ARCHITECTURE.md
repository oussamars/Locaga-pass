# Architecture — LOCAGA Pass

## Overview
Modular monolith: one Next.js app with three route areas sharing one Postgres database.

```
Guest phone ──► /p/[slug]/…        (public, FR/EN)       ┐
Admin laptop ─► /admin/…           (role: admin)          ├─► Server Components / Server Actions / Route Handlers
Merchant phone► /partner/…         (role: partner)        ┘          │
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
| Data access | Drizzle ORM + drizzle-kit migrations, `postgres` driver (M2) |
| Validation | Zod (M2+) |
| i18n | next-intl, cookie-based locale (M3) |
| QR | `qrcode` (M5) |
| Charts | Recharts via shadcn charts (M6) |
| Tests | Vitest 5 (unit/integration, Node env), Playwright 1.65 (E2E, iPhone/Pixel/desktop) |
| CI / Hosting | GitHub Actions, Vercel, Supabase cloud |

## Decisions (ADR log)
- **ADR-001 Modular monolith.** One deployable; modules by domain in `src/server/*`. Microservices would add ops cost with no benefit at this scale.
- **ADR-002 Drizzle over supabase-js + RLS.** All DB access is server-side via Drizzle: typed SQL, real transactions (needed for atomic coupon redemption), easy integration tests. Authorization lives in one layer (`requireRole` + org/partner filters). RLS is enabled with **no policies** on all app tables, so Supabase's auto-generated REST API denies everything to browser keys (defense in depth).
- **ADR-003 Money as integers.** MAD centimes (`*_minor` int columns), rates in basis points (1000 bps = 10%), half-up rounding in one pure module `src/lib/money.ts`.
- **ADR-004 Cache Components off.** Next 16.5 enables Cache Components by default, which requires every cookie/DB read to sit behind Suspense or `use cache`. Almost every route here is request-time (auth, locale cookie, live data), so we use the previous, fully supported model. Revisit before the next Next.js major, where it becomes mandatory.
- **ADR-005 Permanent QR ≠ authentication.** Property QR shows only non-sensitive info. Door/lockbox codes are not stored. Coupon eligibility requires a stay code (per stay, expires at checkout) → signed httpOnly cookie.
- **ADR-006 Rate limiting in Postgres.** Serverless instances don't share memory; a small `rate_limits` table keyed by salted IP hash avoids adding Redis.

## Data model (summary — authoritative schema lives in `src/db/schema.ts` from M2)
All tenant tables carry `organization_id`.
- `organizations`, `profiles` (user ↔ org, role `admin|partner`, optional `partner_id`)
- `properties` (random `public_slug`, status `draft|published|archived`, i18n welcome + guide JSONB, Wi-Fi, times, support WhatsApp)
- `services` (category `car_rental|activity|transfer|home_service`, i18n text, `price_from_minor`, `price_unit`, status)
- `service_requests` (+ `request_status_events`): `new → confirmed|rejected|cancelled`, `confirmed → completed|cancelled`; final amount required to complete
- `analytics_events` (no PII), `rate_limits`
- P1: `partners`, `partner_offers` (discount bps, commission % or fixed), `stays` (hashed code, dates), `coupons` (unique code, expiry, UNIQUE(stay, offer)), `redemptions` (UNIQUE coupon_id, amounts snapshot, commission `receivable|collected`)

## Authorization matrix
| Actor | Can |
|---|---|
| Anonymous | Read published property by slug + published services; submit request (rate-limited); send analytics event |
| Guest with stay cookie | Claim / view own coupons for that stay |
| admin | Everything within own organization |
| partner | Own offers; validate/redeem coupons where `coupon.partner_id = own partner`; own redemptions |

## Environments & secrets
See `.env.example`. `NEXT_PUBLIC_*` values are public by design; `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `STAY_SESSION_SECRET`, `RATE_LIMIT_SALT` are server-only and set in Vercel project settings. Local dev uses the Supabase CLI stack (Docker).

## Future extension points (not built)
PMS/OTA integrations via an `integrations` module, per-property catalogues, staff role, payments, multi-tenant onboarding (organization_id already present everywhere).
