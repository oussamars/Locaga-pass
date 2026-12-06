# Testing — LOCAGA Pass

## Layers (prioritised by business risk)
| Layer | Tool | What | Command |
|---|---|---|---|
| Unit | Vitest | Pure logic: money/commission math, status machine, validation schemas, helpers | `npm test` |
| Integration | Vitest + local Postgres (Supabase CLI) | DB queries, authorization (anon/admin/partner/other org), request lifecycle, coupon redemption incl. concurrency | `npm test` (needs `npm run db:start`) |
| E2E | Playwright (iPhone 15, Pixel 7, desktop) | Critical demo workflows 1–3 through the real UI | `npm run test:e2e` |
| Smoke | Playwright vs prod | Health + key pages on the deployed URL | `E2E_BASE_URL=https://… npm run test:e2e` |
| Manual | Real phones | QR scan, layout, copy Wi-Fi, WhatsApp links | checklist below |

`npm run check` = lint + typecheck + unit/integration + build. Run before every milestone report; CI runs it on every push.

**Integration tests** (`tests/integration/`) run against the local Supabase Postgres using `.env.local`. Each file creates its own throw-away organization and deletes it afterwards. They are **skipped automatically when `DATABASE_URL` is absent** (e.g. CI), so run them locally before every milestone: `npm run db:start && npm run db:reset && npm test`. The "seeded accounts" checks and the auth E2E tests need the demo seed.

**E2E auth tests** run on the desktop project only (Supabase rate-limits sign-ins).

## Must-have test cases
- Invalid / unpublished property slug → 404, no data leak.
- Request: missing fields, end < start, past dates, unpublished service, client-sent price ignored, rate limit.
- Status machine: every invalid transition rejected; complete requires final amount > 0.
- Authorization: anonymous and partner cannot call admin actions; partner cannot see other partners' data; org isolation.
- Money: 500 MAD 10%/10% → 450 / 45 / 405; rounding half-up on odd centimes; fixed-fee commission; zero/negative/huge/non-integer amounts rejected.
- Coupons: expired, already redeemed, other merchant's coupon, unknown code (same generic error), 10 concurrent redemptions → exactly 1 succeeds.
- Analytics aggregates match known fixtures.

## Manual mobile checklist (per milestone touching guest/partner UI)
- [ ] iPhone Safari + Android Chrome: scan printed QR → correct property opens
- [ ] No horizontal scroll; text readable without zoom; tap targets ≥ 44 px
- [ ] FR ↔ EN switch persists across pages
- [ ] Copy Wi-Fi works; WhatsApp link opens the app
- [ ] Slow 3G (DevTools throttling): page usable, loading states visible
- [ ] Request form submit → confirmation reference shown

## Regression
After each milestone: full `npm run check` + full E2E suite. Before demo: smoke suite against production + manual demo script run ×2.
