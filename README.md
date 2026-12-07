# LOCAGA Pass

Mobile-first digital guest concierge and revenue platform for LOCAGA properties (Agadir). Guests scan an in-apartment QR code to open a property guide and request services (cars, excursions, transfers, home services). LOCAGA staff manage the catalogue, process requests and track sales from an admin dashboard.

> **MVP / demo build.** All data is demonstration data. No real payments or reservations.

**Production:** https://locaga-pass.vercel.app · Docs: [PRD](PRD.md) · [Architecture](ARCHITECTURE.md) · [Design](DESIGN.md) · [Tasks](TASKS.md) · [Testing](TESTING.md) · [Deployment](docs/DEPLOYMENT_SETUP.md)

---

## Demo kit

### Accounts & links

| What | Where |
|---|---|
| Guest page — Océan (main demo) | https://locaga-pass.vercel.app/p/k7m2q9xdpa |
| Guest page — Terrasse | https://locaga-pass.vercel.app/p/t4hz8n3wve |
| Draft property (shows "page not found") | https://locaga-pass.vercel.app/p/f9r2c6jmub |
| Admin | https://locaga-pass.vercel.app/login — `admin@locaga.demo` + the password chosen in Part D2 (password manager; local: `LocagaDemo-2026`) |
| Welcome card to print | Admin → Properties → Appartement Océan → **Print welcome card** |
| Support WhatsApp (in the app) | +212 665 663 351 |

### Demo script (≈ 12 minutes)

| # | Time | Show | Say (key message) |
|---|---|---|---|
| 1 | 1 min | Slide or verbal | LOCAGA already pays to acquire every guest. During the stay those guests spend on cars, trips and transfers, but LOCAGA rarely captures it. And staff answer the same questions again and again. |
| 2 | 2 min | Hand a founder the **printed welcome card**: they scan the QR with **their own phone** | No app to install, works in their language (FR/EN automatically). Wi-Fi in one tap, and the **Wi-Fi QR** connects without typing, even without mobile data. Guide: rules, checkout, parking, emergency numbers. |
| 3 | 2 min | On their phone: *Vivez Agadir* → sunset camel ride → 2 people → name + WhatsApp → **Envoyer** | A request in 30 seconds, without an account. The price shown is an estimate, calculated by the server. It's a request, not a booking: LOCAGA confirms on WhatsApp. They get a reference and a status page. |
| 4 | 2 min | Laptop, admin: the **"1 new request just arrived"** banner appears → open it → **Message on WhatsApp** (pre-written in the guest's language) → **Confirm** | Everything arrives in one inbox, live. One click to answer the guest in their language. Every step is recorded in the history. |
| 5 | 1 min | **Complete…** → final amount → back to their phone: **Demandes** tab shows **Terminée**; the request shows **Montant réglé** instead of the estimate | The sale is recorded with its real amount, and the guest sees what they paid. The guest follows all their requests in one place, without an account, even after closing the page. |
| 6 | 2 min | **Analytics**: 30 days → visitors, requests, completed sales, guest journey, sales by category and apartment | Every number comes from real activity. Sales volume is clearly labelled as sales, not profit. Questions this answers: which apartments sell, which services sell, where guests drop off. |
| 7 | 1 min | **Properties → New property** (name, Wi-Fi) → Publish → QR appears → scan it | Staff add an apartment in two minutes, no developer needed, and the printed QR never changes. |
| 8 | 1 min | Verbal | Next steps: connect to LOCAGA's future management platform, add more services and languages, then sell it to other conciergeries (multi-company support is already built in). Partner/affiliate models are deliberately postponed until the right model for Morocco is validated. |

**Questions to prepare for** (honest answers):
- *"Is it secure?"* Yes, for an MVP: no guest accounts or payments, admin protected server-side, the database is locked down so browsers can't read it, rate limits, security headers, automated accessibility and security tests.
- *"What does it cost to run?"* For the demo, Vercel and Supabase free plans. In production: their paid entry plans plus a domain. Get current prices before quoting.
- *"Are these real numbers?"* No: they come from a fictional 60-day history, clearly labelled as a demo.
- *"Can guests pay online?"* Not in the MVP, on purpose: the request → WhatsApp confirmation → pay-on-site flow matches how LOCAGA already works.

### Before the meeting

**The day before**
- [ ] Open the Supabase dashboard (free projects pause after ~7 days without activity) and the production URL.
- [ ] Print 2 welcome cards (A6, 100 % scale) and test-scan both QR codes with an iPhone **and** an Android phone.
- [ ] Record the backup videos: `DEMO_ADMIN_PASSWORD='…' npm run demo:video` (→ `demo-video/`). Watch them once.
- [ ] Rehearse the script twice with a timer.

**The morning of the demo — reset to a clean state**
```bash
cd ~/Developer/Locaga-pass && nvm use
DATABASE_URL="<transaction pooler URL>" NEXT_PUBLIC_SUPABASE_URL="https://<ref>.supabase.co" \
SUPABASE_SECRET_KEY="<sb_secret_…>" SEED_ALLOW_REMOTE=1 SEED_DEMO_PASSWORD="<admin password>" \
npm run db:seed
npm run test:prod     # automated smoke + guest + accessibility checks against production
```
The reseed restores the demo history, removes rehearsal requests and **clears rate limits** (several phones on one Wi-Fi share an IP). Then: open `/admin` on the laptop and stay signed in; check phone battery, laptop charger, hotspot.

**Fallback plan**
| Problem | Plan B |
|---|---|
| Venue Wi-Fi down | Phone hotspot (the app is light) |
| Production unreachable | Play `demo-video/1-guest-iphone.webm` + `2-admin-laptop.webm` |
| A founder's phone can't scan | Use your phone; or type the short URL printed on the card |
| Request form says "Trop de demandes" | Many phones on one Wi-Fi: switch one phone to mobile data, or reseed |

### Real-device checklist (iPhone Safari + Android Chrome)
- [ ] Printed QR opens the right apartment; Wi-Fi QR offers to join the network
- [ ] FR/EN switch, then navigate: language stays
- [ ] "Copier le mot de passe" copies; WhatsApp buttons open WhatsApp with the message typed
- [ ] Request form: date picker, people stepper, keyboard types (phone keypad for WhatsApp), submit → status page
- [ ] Close the browser, scan again → **Demandes** tab lists the request with its current status; home shows the "Vos demandes" card
- [ ] No horizontal scrolling; bottom bar not hidden by the iPhone home indicator
- [ ] Emergency numbers in the guide start a call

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
