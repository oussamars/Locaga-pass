# Tasks — milestones

Each milestone: scope → acceptance criteria → implement → tests → manual check → review → **owner approval** → commit.

> **Scope change (Day 2):** the external partner / affiliate system (partner accounts, coupons, merchant redemption, commissions) is **postponed**. See PRD "Postponed". The freed day goes to guest experience, admin workflows, analytics and reliability (new M7).

| Day | Milestones | Exit gate |
|---|---|---|
| 1 | M0, M1 | ✅ Skeleton + approved design |
| 2 | M2, M2.1 (scope cleanup) | ✅ DB + auth; partner prototype archived and removed |
| 3 | M3, M4 | Guest request reaches admin; first real-phone test; **first cloud deploy** |
| 4 | M5, M6 | Admin catalogue + QR cards + analytics on production |
| 5 | M7 (reallocated: experience & ops polish) | Polished end-to-end flows on production |
| 6 | M8; feature freeze 18:00 | Full demo runs on production twice |
| 7 | Rehearsal ×2, print cards, reseed, backup video | No code changes after noon except blockers |

## M0 — Foundations & deploy skeleton ✅
- [x] Next.js 16.5 + TS strict + Tailwind 4 + ESLint scaffold
- [x] Vitest (unit) + Playwright (iPhone/Pixel/desktop) + `/api/health` smoke test
- [x] GitHub Actions CI (lint, typecheck, test, build)
- [x] Supabase CLI + config (sign-up disabled, min password 10)
- [x] Docs; local Supabase stack starts
- [ ] Supabase cloud project + Vercel deployment (owner, see docs/DEPLOYMENT_SETUP.md) — **needed by end of Day 3**

## M1 — Visual direction ✅
Approved "Coastal" design, logo recreation, shadcn/ui tokens, static mocks at `/design/*` (visual reference until M3/M4 replace them), WhatsApp support link.

## M2 — Data model, seed, auth ✅
- [x] Schema + migration in `supabase/migrations/`, RLS deny-all (verified: browser key reads `[]`)
- [x] Reproducible seed (`npm run db:reset`), login/logout, `requireRole`, safe redirects
- [x] `money.ts`, `request-status.ts`, `codes.ts` (test-first)
- Note: M2 also implemented partner/coupon/stay tables, partner login and atomic coupon redemption, which are now **postponed** → handled by M2.1.

## M2.1 — Scope cleanup ✅
- [x] Prototype archived: tag `archive/partner-coupon-prototype` (pushed)
- [x] Removed: partners/offers/stays/coupons/redemptions tables + enums, `partner` role, `/partner`, `src/server/coupons.ts`, coupon/commission maths, stay/coupon codes, partner seed data + accounts, offer UI in mocks, `STAY_SESSION_SECRET`
- [x] Initial migration regenerated (8 tables, all RLS) — never deployed, so no drop migration needed
**AC:** no partner/coupon/stay tables, routes, roles or UI remain; `npm run check` + E2E green; reset + seed reproducible. ✅

## M3 — Guest portal ✅ (pending owner's real-phone check)
- [x] `/p/[slug]` home, `/guide`, `/services?category=`, `/services/[id]` from the database (published only, guest-safe columns)
- [x] FR/EN with next-intl, locale from cookie → phone language → French; switcher persists; translation parity test
- [x] Shared 404 for unknown / draft / archived links; `noindex`, `same-origin` referrer
- [x] Analytics beacon `/api/events` (page_view, service_view): validated, rate-limited (Postgres), anonymous httpOnly session cookie
- [x] WhatsApp help + request links use the property's number with a prefilled message (interim request path until M4)
- [x] `/design` mocks removed (replaced by real pages)
**AC:** seeded slug works on a real phone; draft property/service never visible; locale persists; no horizontal overflow at 375–430 px.

## M4 — Service requests ✅ (pending owner's manual check)
- [x] Guest request form on every service page, fields by category (activity: date + people; car: pick-up/return; transfer: date + passengers; home service: date); live indicative estimate
- [x] Server action: re-resolves published property + service, validates (`src/lib/request-input.ts`), honeypot, rate limit 10 / 10 min / IP (raised from 5 in M7), server-computed estimate, `request_submitted` analytics event
- [x] Guest status page `/p/[slug]/requests/[ref]`: reference, timeline, details, WhatsApp follow-up; no personal data; scoped to the property
- [x] Admin shell (sidebar, new-request badge), overview (counts + completed sales), inbox with status tabs, request detail with confirm / reject / cancel / complete (final amount in MAD), internal notes, history, WhatsApp hand-off in the guest's language
- [x] Atomic transitions (conditional UPDATE + history in one transaction; database clock for all timestamps)
**AC:** Workflow 2 end-to-end; bad dates / unpublished service / injected price / invalid transition rejected; rate limit enforced (shown as a form message, since it's a server action rather than an HTTP 429). ✅

## M5 — Admin catalogue, QR, welcome card ✅ (pending real-phone scan on production)
- [x] Properties: list (cover, status, request count), create, edit (basics, FR/EN welcome, photos, Wi-Fi, times, rooms, support WhatsApp, full FR/EN guide, contacts), draft / published / archived
- [x] Services: list by category, create, edit (FR/EN texts, inclusions, price + unit in MAD, facts, photo, featured, order, draft / published)
- [x] Photo upload: browser resize → WebP ≤ 2000 px → `/api/admin/media` (admin-only, magic-byte check, ≤ 4 MB) → Supabase Storage bucket `media` (migration `…_storage_media_bucket.sql`); saved URLs must belong to the org's folder or `/demo/`
- [x] QR panel (immutable slug), PNG download, printable bilingual A6 welcome card with property QR + Wi-Fi QR (decoded and verified with an independent QR reader)
- [x] Writable columns allow-listed (a test proved spreading input could overwrite the QR slug)
**AC:** Workflow 1 with a real phone on the deployed URL (needs Part D + `db push` of the new migration).

## M6 — Analytics ✅
- [x] `/admin/analytics`: range filter (7 / 30 / 90 days, Agadir calendar days), 4 KPI tiles with change vs previous period, daily trend (one metric at a time: visitors / requests / sales) with crosshair tooltip + data table, guest-journey funnel, completed sales by category / property, top services, "how these numbers are calculated"
- [x] `src/server/analytics.ts`: SQL aggregates, org-scoped; definitions documented in code and on the page (sales volume ≠ revenue ≠ profit)
- [x] Chart colour validated with the dataviz skill's validator (LOCAGA navy fails as a data colour → Atlantic blue `#1d6fa3`); single hue, no dual axis, values printed on bars
- [x] Deterministic 60-day demo history in the seed (`scripts/seed-history.ts`, moved forward from M7) + a fixed open pipeline (2 new today, 2 confirmed yesterday)
**AC:** numbers match hand-computed fixtures (integration test); completing a request updates the dashboard (E2E). ✅

## M7 — Experience & operations polish ✅
- [x] Loading skeleton on the guest home (scoped with a `(home)` route group so other pages keep real 404 status codes — a regression test guards it); admin loading skeleton; translated guest error page, admin error page, global error page
- [x] Live admin: refresh every 30 s while visible and on focus; "N new requests just arrived" banner + count in the tab title (last-seen count in sessionStorage)
- [x] Internal notes on requests (no status change), shown in the history
- [x] Accessibility gate: axe (WCAG 2.1 A/AA) on guest home, guide, catalogue, service + form, request status, 404, login and all admin pages — no serious/critical violations. Fixed: definition-list structure, badge contrast (4.1 → 5.9:1)
- [x] Lighthouse mobile on guest home (local production build, simulated slow 4G): accessibility 100; performance median ≈ 90 (88–93 over 4 runs) after: Next 16 `priority` → `loading="eager"` + `fetchPriority="high"`, correct `sizes`, one font weight instead of two
- [x] FR/EN copy review (no false "details sent" promise, neutral headings/error titles); unused key removed
- [x] Request form rate limit raised 5 → 10 / 10 min (shared Wi-Fi = shared IP); reseed clears rate-limit counters
- [x] Demo history (done in M6)
**AC:** Lighthouse mobile ≥ 90 (median) and a11y 100 on guest home ✅; lists have loading/empty/error states ✅; new requests appear in an open admin tab without reload ✅

## M8 — Hardening & demo readiness ✅ (owner: real-device pass, Part E, rehearsal)
- [x] Security review: entry-point inventory (all admin paths guarded, public ones validated + rate-limited), secret scan, `npm audit` (prod: 0), security headers (CSP, frame-ancestors, nosniff, referrer, permissions) verified by tests incl. no CSP violations, rate-limit table self-cleaning; accepted risks documented in ARCHITECTURE.md
- [x] `npm run test:prod`: smoke + guest + accessibility E2E against production (DB/admin tests skip) — 47 passed before the M8 deploy; **59 passed, 5 expected skips after it** (headers, CSP enforcement, clickjacking)
- [x] Backup demo videos: `npm run demo:video` (guest on iPhone + admin on laptop), tested locally
- [x] Demo kit (now `docs/DEMO_GUIDE.md`; production prerequisites in `docs/PRODUCTION_CHECKLIST.md`): links/accounts, 12-minute script with key messages, likely questions, day-before & morning checklists, reset procedure, fallback plan, real-device checklist
- [x] Owner: Part E production verification (incl. security-header incident E1, region `dub1`)
- [ ] Owner: real-device pass (iPhone Safari + Android Chrome), two timed rehearsals, printed cards
**AC:** full demo script runs twice on production without intervention (owner rehearsal).

## M8.1 — Guest "My requests" (owner request, 2026-12-07) ✅
- [x] `/p/[slug]/requests`: every request sent from this phone for this apartment, newest first, live status (Reçue / Confirmée / Terminée / Non disponible / Annulée), link to each status page; empty state
- [x] No account: references kept in an httpOnly cookie scoped to `/p/<slug>` (max 20, 90 days), set after a successful request
- [x] "Retrouver une demande": add a request by typing its reference (other phone, cleared browser); same answer for unknown and other-property references; rate-limited (20 / 10 min / IP)
- [x] Entry points: bottom-bar tab "Demandes" (replaces "Expériences", which duplicated Services → Activities), home card while requests exist, link on each status page
- [x] Tests: unit (cookie parsing/limits), integration (property scoping, no personal data), E2E (send → list → admin confirms → status updates; other property never lists it, even with an edited cookie; lookup from a second phone; axe on the list)
**AC:** a guest who closed the tab can find all their requests and their current status in two taps, without an account, and sees nothing they couldn't already see with the reference ✅

## M8.2 — Amount shown to the guest + live banner fix (owner request, 2026-12-07) ✅
- [x] Status page shows one amount at a time:
  - **Estimation** (with "Prix final confirmé sur WhatsApp") while the request is Reçue or Confirmée;
  - **Montant réglé** (the final amount entered by staff, centimes only when non-zero) once Terminée;
  - nothing when Non disponible or Annulée.
- [x] The paid amount is released by the server only for completed requests; the raw final-amount column never reaches guest pages; provider cost is not stored anywhere
- [x] Live admin banner detects arrivals by creation time instead of by "new" count. Before, an arrival while a colleague confirmed another request left the count unchanged and went unnoticed (the cause of an intermittent E2E failure). The tab-title prefix is re-applied after each refresh.
- [x] Tests:
  - unit: arrival detection, including the concurrent case;
  - integration: paid amount per status, creation-time query scoped by organization;
  - E2E: estimate before completion, paid amount after;
  - full E2E suite green 4 runs in a row.
- [x] Favicon + iOS home-screen icon (`src/app/icon.svg`, `src/app/apple-icon.png`, from the LOCAGA mark on navy): found during the Chrome walkthrough (blank tab icon, 404 in the console on every page); smoke test added
- [x] Manual-style walkthrough in real Google Chrome:
  - local production build: 29/29 checks covering guest phone and admin laptop flows (login, live banner, confirm/complete/reject, amounts, My requests, lookup, new property + photo upload + publish, QR + welcome card, analytics, sign out), with no console errors or CSP violations;
  - production, guest side: all checks passed

## M9 — LOCAGA discount shown to guests (owner request, 2026-12-07) ✅
- [x] Admin: "LOCAGA discount (%)" per service (0–50 %, decimals allowed, e.g. 12,5), refused on "on request" services; shown in the services list
- [x] Guest:
  - every price shows the normal price struck through + the discounted price + a "−10 % avec LOCAGA" badge (home cards, catalogue, service page);
  - the service page notes "Réduction LOCAGA de 10 % déjà appliquée";
  - the request form's live estimate shows ~~760~~ 684 MAD and "vous économisez 76 MAD".
- [x] Server:
  - the discount is applied to the unit price with integer basis points (`applyDiscount`, half-up rounding);
  - the request snapshots `discount_bps` and the pre-discount estimate, so later catalogue changes don't alter what the guest was shown;
  - shown on the guest status page and the admin request detail;
  - the database refuses more than 50 %.
- [x] Demo data: −10 % sunset camel ride (380 → 342 MAD), −15 % Dacia Sandero (300 → 255 MAD)
- [x] Migration `20261207161419_service_discounts.sql` (additive): **push it to production before deploying the code**
- [x] Tests:
  - unit (discount math, percentage parsing, estimate breakdown, form validation);
  - integration (snapshot, DB range check, catalogue storage);
  - E2E (guest sees struck-through prices and savings; admin sets/removes a discount; out-of-range refused).
  - Visual check at 375 px in Chrome, FR and EN.

## M11: Health & Beauty (owner request, 2026-12-31)
- [x] T1: four categories (additive migration), one shared category list, admin form and labels, 10 demo services
- [x] T2: home card, catalogue filter with sub-filters, consultation notice on medical pages
- [x] T3: appointment request without free text, admin label and receptionist line, WhatsApp wording, staff messages in the guest's language
- [x] T4: demo history (15 % of requests, 35 % cars), docs
- [x] 11 photos in `public/demo/` (10 services and the home card), sources listed in `public/demo/CREDITS.md`
- [x] Healthcare and beauty separated (owner request): two home cards, two catalogue entries, the salon facial moved to beauty
- [ ] Replace those photos with licensed or own images before real guests
- [ ] Production, by the owner: push the migration, deploy, reseed (in this order)

## M12: Guest experience and catalogue tools (owner request, 2027-01-01)
- [x] T1 Request form: the fixed button says "Choose a date" until the form is on screen (then "Send"); it scrolls to the form and never submits early. Activities ask for a preferred time (morning / afternoon / evening); airport transfers ask for direction, flight number and flight time. Validated on the server, stored in their own columns.
- [x] T2 "You may also like": up to 3 other published services on every service page and on the request status page (not on rejected or cancelled medical requests); never the same service, never a draft.
- [x] T3 Local guide: LOCAGA manages places (restaurants, beaches, pharmacies, supermarkets; FR/EN text, map link) in the admin; guests see the published ones, grouped, each opening a map.
- [x] T4 Currency: MAD by default; the guest can choose EUR or USD next to the language switch. The MAD amount always stays, with "≈ 31 €" beside it. Requests and the admin stay in MAD.
- [x] T5 Admin service list: one compact table with search, category and status filters, and a publish / hide switch per row (admin only, scoped to the organization).
- [x] T6 Family services: built, then removed on the owner's decision (2027-01-01, no real profit). Guests who need equipment ask on WhatsApp.
- [x] T8 Larger "Santé" and "Beauté" cards on the home page; guide card with a photo; optional photo per local place.
- [x] T7 The staff see the new fields on the request page; docs and demo guide updated.
- [ ] Real-phone check by the owner: "Choose a date" must not open the iPhone date picker by itself
- [x] The owner added the local guide photos to `public/demo`
- [ ] Production, by the owner: push the migration, deploy, reseed (in this order)

**AC:** each line above verified by unit, integration or E2E tests; FR and EN complete; axe has no serious violations; no horizontal overflow at 375 px; `npm run check` and E2E green.

## Postponed (not scheduled)
External partner / affiliate system — see PRD. Do not implement without explicit owner approval.
