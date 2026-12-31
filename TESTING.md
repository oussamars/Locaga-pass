# Testing — LOCAGA Pass

## Layers (prioritised by business risk)
| Layer | Tool | What | Command |
|---|---|---|---|
| Unit | Vitest | Pure logic: money math, status machine, validation schemas, codes, authorization rules | `npm test` |
| Integration | Vitest + local Postgres (Supabase CLI) | DB queries, RLS lock-down, authorization (anonymous / admin / other organization), request lifecycle incl. concurrent status changes | `npm test` (needs `npm run db:start`) |
| E2E | Playwright (iPhone 15, Pixel 7, desktop) | Critical demo workflows 1–3 through the real UI | `npm run test:e2e` |
| Smoke | Playwright vs prod | Health + key pages on the deployed URL | `E2E_BASE_URL=https://… npm run test:e2e` |
| Manual | Real phones | QR scan, layout, copy Wi-Fi, WhatsApp links | checklist below |

`npm run check` = lint + typecheck + unit/integration + build. Run before every milestone report; CI runs it on every push.

**Demo history** (`tests/unit/seed-history.test.ts`) runs the seed's generator in memory for a week of start times and checks the 30-day figures, because they change with the day and hour of the reseed.

**Integration tests** (`tests/integration/`) run against the local Supabase Postgres using `.env.local`. Each file creates its own throw-away organization and deletes it afterwards. They are **skipped automatically when `DATABASE_URL` is absent** (e.g. CI), so run them locally before every milestone: `npm run db:start && npm run db:reset && npm test`. The "seeded accounts" checks and the auth E2E tests need the demo seed.

**E2E auth tests** run on the desktop project only (Supabase rate-limits sign-ins).

**Rate-limited flows in E2E:** `auth.spec` runs on desktop-chrome only and `requests.spec` on mobile-safari only (serial), because all test traffic shares one IP.

**E2E setup:** `playwright.config.ts` loads `.env.local`; `tests/e2e/global-setup.ts` clears local rate-limit counters before each run (all test traffic shares one IP). Tests that check database side effects scope their assertions to their own browser session, because tests run in parallel.

## Must-have test cases
- Invalid / unpublished property slug → 404, no data leak.
- Request: missing fields, end < start, past dates, unpublished service, client-sent price ignored, rate limit.
- Status machine: every invalid transition rejected; complete requires final amount > 0.
- Authorization: anonymous users cannot call admin actions; a profile-less Supabase account has no access; organization isolation.
- Money: integer centimes only; MAD input parsing ("1 250,50") without float drift; zero/negative/huge/non-integer amounts rejected; server-side estimate = unit price × quantity.
- Requests: two admins confirming/completing the same request concurrently → exactly one succeeds; completion requires a final amount > 0.
- Analytics aggregates match known fixtures.

## Manual mobile checklist (per milestone touching guest UI)
- [ ] iPhone Safari + Android Chrome: scan printed QR → correct property opens
- [ ] No horizontal scroll; text readable without zoom; tap targets ≥ 44 px
- [ ] FR ↔ EN switch persists across pages
- [ ] Copy Wi-Fi works; WhatsApp link opens the app
- [ ] Slow 3G (DevTools throttling): page usable, loading states visible
- [ ] Request form submit → confirmation reference shown

## Accessibility & performance (M7)
- **Automated:** `tests/e2e/a11y.spec.ts` runs axe-core (WCAG 2.1 A/AA) on guest and admin pages; any serious/critical violation fails the suite. The request-status page and the filled "My requests" list are checked inside `requests.spec.ts`; the empty list in `a11y.spec.ts`.
- **Lighthouse (manual, before a release):** `npm run build && npm run start -- -p 3100`, then
  `CHROME_PATH="$(node -e 'console.log(require("@playwright/test").chromium.executablePath())')" npx lighthouse http://localhost:3100/p/k7m2q9xdpa --only-categories=performance,accessibility --extra-headers='{"Accept-Language":"fr-FR"}'`.
  Run 3–4 times and use the median (scores vary ±3). SEO scores low by design: guest pages are `noindex`.
- **Manual (automated checks find roughly a third of issues):** VoiceOver on iPhone through home → service → request → status; keyboard-only through the admin (tab order, visible focus, dialogs); zoom 200 %.

## Production checks (M8)
- `npm run test:prod` runs `smoke`, `guest` and `a11y` specs against `E2E_BASE_URL` (default: production). Tests needing the local database or the admin password skip themselves; no data is changed except anonymous analytics page views.
- Security headers and "no CSP violations in the browser" are part of `smoke.spec.ts`.

## Regression
After each milestone: full `npm run check` + full E2E suite. Before demo: smoke suite against production + manual demo script run ×2.
