# Tasks — milestones

Each milestone: scope → acceptance criteria → implement → tests → manual check → review → **owner approval** → commit.

| Day | Milestones | Exit gate |
|---|---|---|
| 1 | M0, M1 | Live HTTPS skeleton; palette/logo approved |
| 2 | M2 + money/redemption logic (test-first) + start M3 | Login works; money tests green; seeded cloud DB |
| 3 | M3, M4 | Guest request reaches admin; first real-phone test |
| 4 | M5, M6 | P0 deployed; scope-trim decision |
| 5 | M7 | Coupon workflow on production |
| 6 | M8; feature freeze 18:00 | Full demo runs on prod |
| 7 | Rehearsal ×2, print cards, reseed, backup video | No code changes after noon except blockers |

## M0 — Foundations & deploy skeleton
- [x] Next.js 16.5 + TS strict + Tailwind 4 + ESLint scaffold
- [x] Vitest (unit) + Playwright (iPhone/Pixel/desktop) + `/api/health` smoke test
- [x] GitHub Actions CI (lint, typecheck, test, build)
- [x] Supabase CLI + config (sign-up disabled, min password 10)
- [x] Docs: PRD, ARCHITECTURE, DESIGN (stub), TASKS, TESTING, CLAUDE, README
- [x] Local Supabase stack starts (`npm run db:start`)
- [ ] Supabase cloud project created (owner) — see docs/DEPLOYMENT_SETUP.md
- [ ] Vercel project linked to GitHub, live on HTTPS, smoke test green against prod — see docs/DEPLOYMENT_SETUP.md

**AC:** `npm run check` green locally and in CI; health endpoint live on HTTPS; no secrets in repo.

## M1 — Visual direction
- [x] Brand tokens extracted from locaga.com; logo recreated as SVG (demo only)
- [x] Two themes (A Coastal / B Night) as semantic tokens; WCAG AA contrast unit tests
- [x] Static guest home mock + admin overview/requests mock at `/design`
- [x] E2E: no horizontal overflow at 375/390/430 px, both themes
- [x] Photos added to `public/demo/` (Sandero photo from Wikimedia Commons, credited)
- [x] Direction approved: Coastal + traveller refinements; Night theme removed
- [x] shadcn/ui initialised (radix-nova) with LOCAGA values mapped onto shadcn tokens
- [x] WhatsApp support link (owner's number) via `src/lib/whatsapp.ts`
- Note: `/design/*` stays as the visual reference until M3 replaces it with real data-driven pages
**AC:** good at 375/390/430 px; a11y check ≥ 90; owner picks a direction.

## M2 — Data model, seed, auth
- [x] Full schema (13 tables, P0 + P1) in `src/db/schema.ts`; migration in `supabase/migrations/` (drizzle-kit, Supabase naming)
- [x] RLS enabled with no policies on every table (verified: browser key reads `[]`)
- [x] Reproducible seed (`npm run db:reset` / `db:seed`): 1 org, 3 properties (1 draft), 10 services (1 draft), 2 partners + offers, 2 stays, 3 demo accounts
- [x] Login/logout (Supabase Auth), proxy session refresh, `requireRole` / `requireRoleForAction`, safe `?next=` redirects
- [x] `money.ts`, `request-status.ts`, `codes.ts` (test-first) + atomic `redeemCoupon` with concurrency test
**AC:** reset+seed reproducible; `/admin` redirects when logged out; partner can't open `/admin`; browser key can't read tables; money + status-machine tests green; 10 concurrent redeems → 1 success. ✅

## M3 — Guest portal
Home, guide, catalogue, service detail, FR/EN, 404 for unknown/draft, analytics events.
**AC:** seeded slug works on a real phone; draft data never leaks; locale persists.

## M4 — Service requests
Guest form (category-specific validation), rate limit + honeypot, confirmation; admin inbox, filters, detail, transitions, final amount, history, WhatsApp link.
**AC:** Workflow 2 end-to-end; bad dates / unpublished service / injected price / invalid transition rejected; rate limit returns 429.

## M5 — Admin properties & services, QR, welcome card
CRUD, cover image upload, publish toggles, QR download, printable card (property QR + Wi-Fi QR), preview.
**AC:** Workflow 1 with a real phone on the deployed URL.

## M6 — Analytics
KPIs + charts from SQL aggregates (7/30 days), funnel, by category/property; sales volume ≠ profit labelling.
**AC:** numbers match fixture expectations; completing a request updates figures.

## M7 — Partners, coupons, merchant portal
Partner/offer admin, stay-code entry, coupon claim/view with QR, merchant validate → preview → redeem → history, commission receivable/collected.
**AC:** Workflow 3; 500 → 450 / 45; expired / other merchant / reused / bad amount rejected; 10 concurrent redeems → exactly 1 success.

## M8 — Hardening & demo readiness
States polish, real-device pass, security review, E2E against prod, reset script, demo guide, backup video.
**AC:** full demo script runs twice on production without intervention.
