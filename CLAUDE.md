# LOCAGA Pass — project rules for AI assistants

Read `PRD.md` (what/why), `ARCHITECTURE.md` (how), `TASKS.md` (where we are) before working.

## Workflow (non-negotiable)
- Work one milestone at a time from `TASKS.md`. Implement only the approved scope.
- Define acceptance criteria before coding. A milestone is done only when its criteria are verified, not when it compiles.
- Run `npm run check` (lint, typecheck, unit/integration tests, build) and relevant E2E before reporting.
- Never claim a test passed unless it was executed in this session. Report: implemented / automatically verified / needs manual verification / simulated / known limitations.
- Stop after each milestone and wait for the owner's explicit approval. Commit only after approval, in small commits on a branch.
- Explain non-obvious decisions; the owner must be able to defend the code. No unrelated refactors.

## Technical rules
- Next.js 16.5 App Router. APIs differ from older versions (e.g. `middleware` is now `proxy.ts`). Before using an unfamiliar API, read `node_modules/next/dist/docs/`. Cache Components is OFF (ADR-004).
- Node 24 (`.nvmrc`). Package manager: npm.
- Database access only on the server, through `src/server/*` modules marked `import "server-only"`. The browser never talks to Postgres or Supabase data APIs.
- Every protected server action / route handler starts with `requireRole(...)` and filters every query by `organizationId`. `proxy.ts` is not a security boundary.
- Validate every input with Zod on the server. Never trust client-sent prices, amounts or statuses.
- Money: integer minor units (MAD centimes), rates in basis points, all math in `src/lib/money.ts`. No floats for money.
- Request status changes go through the state machine and conditional `UPDATE … WHERE status = expected`.
- Secrets only in env vars; `NEXT_PUBLIC_*` must never hold secrets. No real guest data, no real payments.
- Guest UI is FR + EN (next-intl, cookie locale, no locale in URL). Admin UI in English.
- Add dependencies only when they solve a clear problem; record why in `ARCHITECTURE.md`.

## Scope guard
- The external partner / affiliate system (partner accounts or portals, coupons, merchant validation, affiliate commissions, cashback) is POSTPONED. Do not add tables, APIs, routes or UI for it, and do not propose a partnership business model, without the owner's explicit approval. External providers are managed by LOCAGA staff through the admin catalogue.
