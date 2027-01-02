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
- **ADR-002 Drizzle over supabase-js + RLS.** All DB access is server-side via Drizzle: typed SQL, real transactions (atomic status changes), easy integration tests. Authorization lives in one layer (`requireRole` + organization filters). RLS is enabled with **no policies** on all app tables, so Supabase's auto-generated REST API denies everything to browser keys (defense in depth).
- **ADR-003 Money as integers.** MAD centimes (`*_minor` int columns), rates in basis points (1000 bps = 10%), half-up rounding in one pure module `src/lib/money.ts`.
- **ADR-004 Cache Components off.** Next 16.5 enables Cache Components by default, which requires every cookie/DB read to sit behind Suspense or `use cache`. Almost every route here is request-time (auth, locale cookie, live data), so we use the previous, fully supported model. Revisit before the next Next.js major, where it becomes mandatory.
- **ADR-005 Permanent QR ≠ authentication.** Property QR shows only non-sensitive info (guide, Wi-Fi, catalogue). Door/lockbox codes are not stored. Anything guest-specific in future needs a separate per-stay credential.
- **ADR-007 Partner/affiliate system postponed (Day 2).** No partner tables, roles, routes or coupon logic in the MVP. Providers (LOCAGA Cars, AgadirVisit, drivers) are catalogue entries managed by LOCAGA staff. Extension point once a model is approved: a separate `partners` module and tables referencing `organizations`/`services`, without changing the request lifecycle. The removed prototype is archived in Git (TASKS M2.1).
- **ADR-006 Rate limiting in Postgres.** Serverless instances don't share memory; a small `rate_limits` table keyed by salted IP hash avoids adding Redis.

## Implementation notes (M2, cleaned in M2.1)
- **Migrations:** edit `src/db/schema.ts` → `npm run db:generate` → SQL lands in `supabase/migrations/` (Supabase timestamp naming). Apply locally with `npm run db:reset`; to the cloud with `npx supabase db push --remote` (after `supabase link`).
- **DB client:** `src/db/client.ts`, postgres.js with `prepare: false` (required by Supabase's transaction pooler on Vercel), TLS `require` for every non-local host unless the URL sets `sslmode` (`src/db/connection.ts`; encrypts without CA pinning — upgrade to `verify-full` with Supabase's CA certificate for production), 15 s connect timeout.
- **Seed diagnostics:** the seed prints the connection target without the password, runs a read-only preflight before any write, refuses mixed local/remote or cross-project settings, and prints the full error `cause` chain with secrets masked (`describeDbError`).
- **Auth flow:** `/login` server action → `supabase.auth.signInWithPassword` (cookies via `@supabase/ssr`) → profile lookup in our DB → redirect to `/admin` (safe `?next=`). `src/proxy.ts` refreshes sessions on `/admin` and `/login` only. Pages call `requireRole()`, actions call `requireRoleForAction()`; identity comes from `getClaims()` (verified JWT), role/org from the `profiles` table.
- **Codes:** `src/lib/codes.ts` — crypto-random, no look-alike characters (QR slugs, request references).
- **Seed:** `scripts/seed.ts` + `scripts/seed-data.ts`; fixed QR slugs so printed cards survive reseeds; refuses non-local databases unless `SEED_ALLOW_REMOTE=1` + `SEED_DEMO_PASSWORD`.

## Guest portal (M3)
- **Routes:** `src/app/p/[slug]/` — layout resolves the published property (404 otherwise) and wraps pages in `NextIntlClientProvider`; `data.ts` holds per-request `cache()` loaders.
- **Data access:** `src/server/guest.ts` — published-only, organization-scoped, explicit guest-safe column lists; slug/UUID format checked before querying.
- **i18n:** next-intl without locale routing. `src/i18n/request.ts` negotiates cookie → Accept-Language → `fr`; messages in `messages/{fr,en}.json`; DB content is `{fr,en}` JSON picked with `localized()`.
- **Analytics:** client beacon (`TrackEvent`) → `POST /api/events` → validation, rate limit (hashed IP), published check, anonymous `lp_sid` cookie (httpOnly, Secure on HTTPS) → `analytics_events`. Beacons only fire in real browsers (no prefetch/bot counts).
- **Rate limiting:** `src/server/rate-limit.ts`, atomic UPSERT per fixed window in `rate_limits`; IPs stored only as salted SHA-256.

## Service requests (M4)
- **Guest submit:** `src/app/p/[slug]/services/[serviceId]/actions.ts` (Server Action). Slug/service id are identifiers only; both are reloaded (published, same org). Validation in `src/lib/request-input.ts` (shared with the form for hints). Estimate = catalogue price × people / days (`estimateMinor`), computed on the server. Honeypot + Postgres rate limit (10 / 10 min / hashed IP — shared Wi-Fi shares one IP).
- **Lifecycle:** `src/server/requests.ts` — `transitionRequest` reads the current status, checks the state machine, then `UPDATE … WHERE status = current` + history insert in one transaction (concurrent clicks → one winner). Timestamps use the database's `now()` (one clock).
- **Admin:** `src/app/admin/layout.tsx` guards all `/admin` pages with `requireRole`; the status action re-checks with `requireRoleForAction` and scopes by organization. Final amounts typed in MAD are parsed with `madToMinor`.
- **Privacy:** the guest status page shows no name/phone/email and only resolves a reference on its own property.

## Catalogue management & QR (M5)
- **Server:** `src/server/catalog.ts` — org-scoped CRUD; explicit column allow-lists (no spreading of input); `publicSlug` generated once on creation and never updatable.
- **Forms:** parsed by `src/lib/catalog-input.ts` (pure, tested). Admin forms submit through `startTransition` instead of `<form action>` so React 19 doesn't reset fields on validation errors.
- **Media:** client resizes (canvas → WebP, ≤ 2000 px) → `POST /api/admin/media` (admin-only, magic-byte type detection, ≤ 4 MB under Vercel's 4.5 MB limit) → public bucket `media/{organizationId}/{uuid}.webp`. No storage policies: browsers can read public objects but never write. Next image optimizer allows only `…/storage/v1/object/public/media/**`; `dangerouslyAllowLocalIP` is enabled only when Supabase is local.
- **QR:** `src/lib/qr.ts` (`qrcode`): property URL = `NEXT_PUBLIC_APP_URL` + `/p/{slug}`; Wi-Fi payload `WIFI:T:WPA;S:…;P:…;;` with escaping. Printable card at `/print/properties/[id]/card` (outside the admin shell, still `requireRole`).

## Analytics (M6)
- **Queries:** `src/server/analytics.ts` — one SQL pass per block (KPIs for current + previous period, daily series via `generate_series`, breakdowns with `FILTER`), all scoped by organization. Days are `Africa/Casablanca` calendar days (`created_at at time zone …`).
- **Definitions:** visitors = distinct anonymous sessions with a page view; requests/confirmed/completed = requests created in the period by current status; completed sales (gross) = final amounts of requests completed in the period.
- **UI:** stat tiles and ranked bars are plain HTML; only the daily trend uses Recharts (via shadcn `chart`). Chart rules from the dataviz skill: one validated hue (`--chart-1: #1d6fa3`), no dual axis (metric switch instead), hairline solid grid, values at bar tips, a data table mirroring the chart.
- **Demo history:** `scripts/seed-history.ts` — seeded PRNG, fictional guests (+44 7700 900xxx drama-reserved numbers), `REQ-D…` references (real references never contain 0/1, so they can't collide).

## Polish & operations (M7)
- **Loading boundaries:** only the guest home has `loading.tsx` (route group `(home)`). A loading boundary makes Next.js stream with HTTP 200 before the page runs, which would turn `notFound()` on service/request pages into soft 404s.
- **Error boundaries:** `src/app/p/[slug]/error.tsx` (translated, retry + WhatsApp), `src/app/admin/error.tsx`, `src/app/global-error.tsx`.
- **Live admin:** `LiveRefresh` (client) calls `router.refresh()` every 30 s when the tab is visible and on focus; compares the "new" count with the last value stored in `sessionStorage` (component state is lost when the component is re-created).
- **Internal notes:** history events with `from_status = to_status` (`addRequestNote`).
- **Live banner (M8.2):**
  - detects arrivals by **creation time**, not by count: `recentNewRequestTimes`, compared in `src/lib/live-arrivals.ts` with the newest time the tab has seen, kept in `sessionStorage`. With a count, one arrival plus one confirmation by a colleague cancel out.
  - The "(n)" tab-title prefix is re-applied after every render, because `router.refresh()` rewrites `document.title` from page metadata.

## LOCAGA discount (M9)
- **Storage:** `services.discount_bps`, in integer basis points (1_000 = 10 %). 0 means no discount. Staff set it in the admin as a percentage (`percentToBps`, 0–50 %). The database also enforces `BETWEEN 0 AND 5000`.
- **Math:** `applyDiscount` in `src/lib/money.ts` applies the discount to the **unit** price first, rounding the discount half-up to the centime. `estimateBreakdown` then multiplies, so "342 MAD / pers." × 2 = 684 MAD. The form's live hint and the server use the same function, and the server recomputes it from the catalogue.
- **Snapshot:** each request stores `discount_bps` and `estimated_list_amount_minor` (the pre-discount estimate). If staff change the discount later, the guest's status page and the admin still show what the guest was shown.
- **Scope:** a price reduction on LOCAGA's own catalogue. It is **not** the postponed partner/coupon system: no partner accounts, codes, redemption or commissions.
- **Final amount:** staff still enter what the guest actually paid; the discount only affects the displayed price and the estimate.

## LOCAGA margin and earnings
- **Storage:** `services.margin_bps` (nullable, 0–10_000 = 0–100 %). It is the share of what the guest pays that LOCAGA keeps: 100 % for LOCAGA's own services, less for activities run by an outside operator. `null` = not set. Internal: guest queries never select it.
- **Snapshot:** when a request is **completed**, the service's current margin is copied to `service_requests.margin_bps`, in the same `UPDATE` as the final amount. Changing a margin later does not rewrite past earnings.
- **Earnings** = final amount × margin, rounded half-up to the centime: `marginAmount` in `src/lib/money.ts`, and the same formula in SQL in `src/server/analytics.ts`. The margin used is `coalesce(request snapshot, service margin)`, so requests completed before margins existed still count once a margin is set. Sales with no margin anywhere are **not** counted. They are shown as "margin not set", never guessed.
- **Scope:** an internal margin on LOCAGA's own catalogue, not the postponed partner/affiliate system (no partner accounts, coupons or commissions owed by third parties).

## Healthcare and Beauty (M11)
- **Categories:** `src/lib/categories.ts` is the only list. The database enum, the admin labels, the guest filters and the request rules read it. `health`, `dental`, `medical_aesthetics` and `beauty` were appended to the Postgres enum. Never reorder or remove a value.
- **Two entries:** guests see "Santé" and "Beauté" separately, each with its own home card and catalogue chip. "Santé" (`?category=healthcare`) groups `health`, `dental` and `medical_aesthetics`. That group exists only in code. "Beauté" is the plain `beauty` category.
- **Order of "Tout":** `mixedOrder()` puts the cars first and spreads the other types evenly. The order is fixed, so the list stays the same between visits. A filtered list keeps the order by category.
- **Home card photos:** `HEALTHCARE_COVER` and `BEAUTY_COVER` in `src/lib/categories.ts`. They are part of the code, so staff can't change it in the admin.
- **Two request types:** `services.attributes.consultation = true` makes a service a medical consultation. Staff choose this per service. The server reads the flag from the database, never from the form.
- **No health data:** a consultation form has no free-text field. The guest picks an appointment type, a time and a language from fixed lists (`src/lib/appointment.ts`). `validateRequestInput` drops any message sent anyway.
- **Storage:** the three choices are saved in `service_requests.notes` as one line, for example `Appointment: First consultation · Preferred time: Morning · Language: English`. No column was added. `isAppointmentSummary()` recognises that line, so a request stays an appointment if staff change the service later. The guest status page receives a yes/no flag, never the notes.
- **Staff messages:** WhatsApp texts use the guest's language. `src/i18n/request.ts` honours the locale passed to `getTranslations({ locale })`. Before M11 it ignored it and used the staff browser's language.
- **Scope:** clinics and salons are a text in the service's "Provider" field. There are no partner accounts, portals or commissions.

## Guest experience and catalogue tools (M12)
- **Time fields.** `requestFieldsFor(category)` in `src/lib/request-input.ts` decides which fields a service asks for. The form, the server and the seed all call it. The category comes from the database. Values are stored in `preferred_time`, `transfer_direction`, `flight_number` and `flight_time`. Medical consultations still keep their time in the receptionist line.
- **Display currency.** `src/lib/currency.ts` holds the reference rates (Bank Al-Maghrib, 31 December 2026) as integer centimes. Someone must update them by hand. The choice is in the `lp_cur` cookie for one year. Requests, WhatsApp messages and the admin use MAD only.
- **Local guide.** `local_places` belongs to the organization, so every apartment shows the same list. `parseMapUrl` accepts https links to a fixed list of map hosts and compares the host exactly. A place can have a photo, either a file in `public/demo` or an admin upload. `isAllowedImageRef` checks it.
- **Related services.** `src/lib/related.ts` is a fixed table of categories that go together. It never suggests a medical service.
- **Publish switch.** `setServiceStatus` writes only the status. The browser sends the wanted state, so a double click cannot reverse it. "Hidden" in the list is the `draft` status.

## Amounts shown to the guest (M8.2)
One amount at a time on the status page:
- the server **estimate** while the request is open (new, confirmed);
- the **amount paid** once completed (`paidAmountMinor`, derived on the server from `final_amount_minor` only when `status = completed`);
- nothing for rejected or cancelled requests.

Showing both would invite "why is it different?" questions, which are better handled on WhatsApp. What LOCAGA pays a provider is not stored and must never be shown to guests.

## Guest "My requests" (M8.1)
- **No account.** On a successful request, the server sets the httpOnly cookie `lp_req` with `path=/p/<slug>`, so each apartment has its own list and other pages never receive it. It holds up to 20 references for 90 days. The logic lives in `src/lib/my-requests.ts` and is unit-tested.
- **Why the cookie isn't signed.** It grants nothing on its own:
  - the list goes through `listPublicRequests`, which uses the same column allow-list as the status page (`publicRequestColumns`: no name, phone, email, notes or final amount) and is filtered by property;
  - a reference is already the key to its status page, so editing the cookie is equivalent to typing references into the URL.
- **Lookup by reference** (`findMyRequest`):
  - it gives the same answer for an unknown reference and for one belonging to another property;
  - it is rate-limited to 20 attempts / 10 min per hashed IP;
  - it accepts `7k2p9x`, `req-7k2p9x` and `REQ-7K2P9X`.
- **Navigation.** The bottom-bar tab "Expériences" became "Demandes". Activities remain reachable from the home page section and the Services category filter.

## Security review (M8)
| Area | Status |
|---|---|
| Entry points | Every admin route handler, page and Server Action calls `requireRole`/`requireRoleForAction` and scopes by organization. Public entry points (`/api/events`, guest request action, login, locale) validate input; public mutations are rate-limited (hashed IP). |
| Data exposure | RLS deny-all on all tables (browser keys read nothing); guest pages use explicit column lists; request status page and "My requests" list share one no-personal-data column list and are scoped to the property; draft/unknown links → identical 404. |
| Money & integrity | Prices/estimates computed server-side; integer centimes; atomic status transitions; QR slug immutable (column allow-lists). |
| Transport & headers | TLS required to remote Postgres; HSTS from Vercel; CSP (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri`/`form-action 'self'`), `X-Frame-Options: DENY`, `nosniff`, strict referrer, Permissions-Policy; `x-powered-by` removed. |
| Uploads | Admin-only, magic-byte type check (no SVG/HTML), size cap, org-scoped paths, URL allow-list on save. |
| Secrets | Server-only env vars; seed/admin output redacted; secret scan of tracked files clean; `.env.local` never committed. |
| Dependencies | `npm audit --omit=dev`: 0 vulnerabilities. 4 moderate in dev-only `drizzle-kit → esbuild` (dev-server issue; we never run esbuild's server; nothing deployed). |

**Accepted for the MVP (fix before a real launch):**
- CSP keeps `'unsafe-inline'` for scripts (Next.js without nonces) → move to nonce-based CSP via `proxy.ts`.
- Postgres TLS is `require` (encrypted, no CA pinning) → `verify-full` with Supabase's CA certificate.
- Single admin role; no audit log beyond request history; no 2FA (Supabase MFA available).
- Guest phone numbers stored for follow-up → retention policy + privacy notice (Moroccan law 09-08 / CNDP) before real guests.
- Rate limiting by IP is coarse (shared Wi-Fi / mobile carriers' NAT).
- Request references (`REQ-` + 6 symbols, ≈ 887 million combinations) are the guest's only key; the status page itself is not rate-limited. A guess reveals no personal data. Before a real launch: rate-limit status lookups or lengthen references.

## Data model (summary — authoritative schema: `src/db/schema.ts`)
All tenant tables carry `organization_id`.
- `organizations`, `profiles` (user ↔ org, role `admin`; a `staff` role can be added later)
- `properties` (random `public_slug`, status `draft|published|archived`, i18n welcome + guide JSONB, Wi-Fi, times, support WhatsApp)
- `services` (category `car_rental|activity|transfer|home_service|health|dental|medical_aesthetics|beauty`, i18n text, `price_from_minor`, `price_unit`, status)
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
