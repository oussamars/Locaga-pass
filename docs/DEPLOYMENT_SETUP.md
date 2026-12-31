# LOCAGA Pass — Cloud setup guide (Supabase + Vercel)

> **Context for an AI assistant helping with this guide:** LOCAGA Pass is a Next.js 16.5 (App Router, TypeScript, Node 24) web app in a GitHub repository. It uses **Supabase** (hosted PostgreSQL + Auth + Storage) as its backend and is deployed on **Vercel**. Database access is server-side only, through Drizzle ORM and a Postgres connection string. Local development already works with the Supabase CLI (`npm run db:start`). This guide sets up the **cloud** versions so that the app is reachable on a public HTTPS URL, which the in-apartment QR codes will point to. It is an MVP demo: no real customer data, no payments.

---

## Progress

| Part | What | Status |
|---|---|---|
| A | Create the Supabase cloud project | ✅ Done |
| B | Deploy on Vercel (`https://locaga-pass.vercel.app`) | ✅ Done |
| C | Connect Vercel to Supabase (environment variables) | ✅ Done |
| D | Create the tables and demo data in the cloud database | ✅ Done (both migrations + seed, TLS, pooler transaction mode) |
| E | Verify production (route checklist + smoke test) | ✅ Done (2026-12-07): manual route checks passed; M8 deployed (`925bf68`); functions in Dublin (`dub1`); `npm run test:prod` 59 passed, 5 expected skips |

> Parts A–E are done and verified. Production serves guest pages from the cloud database.

---

## 1. What these two services are (and why we need them)

### Supabase cloud — "the backend in the cloud"
- **What it is:** a hosted PostgreSQL database plus user authentication (logins) and file storage (images), managed for us.
- **Why we need it:** on your laptop, the database runs in Docker (`npm run db:start`). That only exists while your Mac is on. Phones scanning a QR code in an apartment need a database that is **always online**. Supabase cloud is that database.
- **What we use from it:**
  - **Postgres:** properties, services, guest requests, analytics…
  - **Auth:** LOCAGA staff logins (no public sign-up).
  - **Storage:** property and service photos uploaded from the admin.
- **Cost:** the free plan is enough for the demo. ⚠️ Free projects **pause after ~7 days without activity**. Open the project dashboard (or the app) the day before and the morning of the meeting.

### Vercel — "the web server in the cloud"
- **What it is:** a hosting platform made by the creators of Next.js. It builds the app from GitHub and serves it on a public **HTTPS** URL such as `https://locaga-pass.vercel.app`.
- **Why we need it:** QR codes must open a real URL on any phone, anywhere. HTTPS is also required for things like the "copy Wi-Fi password" button.
- **How it works:** every `git push` to `main` triggers a new **production deployment**. Pushes to other branches create **preview deployments** with their own URLs, which are handy to test before merging.
- **Cost:** the free Hobby plan is enough for the demo.

### How they connect
```
Phone (QR scan) ──HTTPS──► Vercel (Next.js app) ──Postgres connection──► Supabase (database, auth, storage)
```
Vercel knows how to reach Supabase through **environment variables** (secret settings) that you copy from Supabase into Vercel. They are never committed to Git.

---

## 2. Part A — Create the Supabase cloud project (≈10 min) ✅ Done

1. Go to **https://supabase.com** → **Sign in** (GitHub login is easiest).
2. Click **New project**.
   - **Organization:** your personal org (create one if asked).
   - **Project name:** `locaga-pass`
   - **Database password:** click **Generate a password**, then **save it in a password manager now**. You need it for the connection string and it cannot be shown again (only reset).
   - **Region:** **West EU (Ireland)** or **Central EU (Frankfurt)**, the closest to Morocco.
   - **Plan:** Free.
3. Click **Create new project** and wait 1–2 minutes until the dashboard is ready.
4. **Disable public sign-ups** (only LOCAGA staff get accounts, created by us):
   - Left menu → **Authentication** → **Sign In / Providers** (or **Settings**) → turn **off** "Allow new users to sign up".
   - Leave **Email** provider enabled (admins log in with email + password).
5. **Collect the values we will need later** (do not paste them anywhere public, including chats or screenshots):

| Name we use | Where to find it in Supabase | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Project Settings → API / Data API** → Project URL (`https://xxxx.supabase.co`) | No (public by design) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Project Settings → API Keys** → Publishable key (`sb_publishable_…`) | No (public by design; our database rules deny it any table access) |
| `SUPABASE_SECRET_KEY` | **Project Settings → API Keys** → Secret key (`sb_secret_…`) | **YES** |
| `DATABASE_URL` | **Connect** button (top bar) → **ORMs / Connection string** → **Transaction pooler** (port **6543**). Replace `[YOUR-PASSWORD]` with the database password from step 2. | **YES** |

> Why the **transaction pooler** (port 6543)? Vercel runs the app as many short-lived serverless functions. Each would open its own database connection and quickly exhaust Postgres. The pooler shares a small set of connections between them.

You don't need to create tables by hand. In milestone **M2**, our migration scripts create the whole schema and the demo data automatically.

---

## 3. Part B — Deploy on Vercel (≈10 min) ✅ Done

Prerequisite: the code is pushed to GitHub (`git push origin main`).

1. Go to **https://vercel.com** → **Sign up / Log in with GitHub**.
2. **Add New… → Project** → **Import Git Repository**.
   - If the repo `Locaga-pass` isn't listed: click **Adjust GitHub App Permissions** and give Vercel access to that repository.
3. Configure the project:
   - **Project name:** `locaga-pass`. This gives the URL `https://locaga-pass.vercel.app` if it is free; otherwise Vercel adds a suffix.
   - **Framework preset:** Next.js (auto-detected).
   - **Root directory:** `./` (leave default).
   - **Build command / Output / Install:** leave defaults (`next build`, `npm install`).
   - **Environment variables:** for **now (M0/M1) none are required**; the current pages don't use the database. Add them in Part C when we reach M2.
4. Click **Deploy** and wait ~1–2 minutes.
5. Open the URL Vercel shows, and check:
   - `https://<your-url>/` → "LOCAGA Pass" page
   - `https://<your-url>/api/health` → `{"status":"ok",…}`
   - (Guest pages need Parts C and D first; see Part E for the full list.)
6. **Settings to adjust once:**
   - **Settings → General → Node.js Version:** **24.x** (matches `.nvmrc`).
   - **Settings → Functions → Function Region:** choose the one closest to the Supabase region (e.g. **Paris `cdg1`** or **Frankfurt `fra1`** for an EU Supabase project). Database calls between distant regions add latency to every page.
7. **Send the production URL to Claude.** It goes into `NEXT_PUBLIC_APP_URL` and into the printed QR codes, so it must be stable. If LOCAGA later gives a subdomain such as `pass.locaga.com`, it is added under **Settings → Domains** **before** printing QR cards.

---

## 4. Part C — Connect Vercel to Supabase ✅ Done

1. Vercel → your project → **Settings → Environment Variables**.
2. Add each variable below for the **Production** and **Preview** environments:

| Key | Value |
|---|---|
| `NEXT_PUBLIC_APP_URL` | your production URL, e.g. `https://locaga-pass.vercel.app` (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL` | from Part A |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | from Part A |
| `SUPABASE_SECRET_KEY` | from Part A — mark as **Sensitive** |
| `DATABASE_URL` | transaction pooler string from Part A — mark as **Sensitive** |
| `RATE_LIMIT_SALT` | run `openssl rand -base64 32` in your terminal and paste the result — **Sensitive** |

3. **Redeploy:** Deployments → latest → **⋯ → Redeploy**. Environment variables only apply to new deployments.
4. In **Supabase → Authentication → URL Configuration**, set **Site URL** to the production URL.

**Golden rules for secrets**
- Never put a secret in a variable whose name starts with `NEXT_PUBLIC_`. Those values are sent to every browser.
- Never commit `.env.local` (already git-ignored) and never paste secret keys into chats, issues or screenshots.
- If a secret leaks: Supabase → API Keys → **roll/regenerate** the key (or reset the DB password), then update Vercel and redeploy.

---

## 5. Part D — Create the tables and demo data in the cloud database ✅ Done

**Why:** locally, `npm run db:reset` builds the database in Docker. The cloud database is a separate, empty Postgres. It needs the same tables (from `supabase/migrations/`) and the demo content (properties, services, the admin account).

Run everything from the project folder on your laptop (`cd ~/Developer/Locaga-pass && nvm use`).

**D1. Link the project and create the tables**
```bash
npx supabase login                                  # opens the browser once
npx supabase link --project-ref <your-project-ref>  # ref = the "xxxx" in https://xxxx.supabase.co
npx supabase db push --remote                       # applies supabase/migrations/*.sql to the CLOUD project
```
- `link` asks for the **database password** from Part A.
- `db push --remote` lists the migration(s) it will apply → answer **Y**. Always pass `--remote` for the cloud: without it the CLI may target the local stack.
- Check: Supabase dashboard → **Table Editor** shows `organizations`, `properties`, `services`, `service_requests`, … (8 tables, each with an "RLS enabled" badge).

**D2. Load the demo data and create the admin account**

The seed refuses cloud databases by default (a safety guard), so you allow it explicitly and choose a **strong admin password** (not the local `LocagaDemo-2026`). Type this in **your own terminal only**, never in a chat:
```bash
DATABASE_URL="<transaction pooler URL from Part A>" \
NEXT_PUBLIC_SUPABASE_URL="https://<ref>.supabase.co" \
SUPABASE_SECRET_KEY="<sb_secret_… from Part A>" \
SEED_ALLOW_REMOTE=1 \
SEED_DEMO_PASSWORD="<a strong password, 12+ characters>" \
npm run db:seed
```
Expected output, in order:
1. `Seeding REMOTE database at aws-0-….pooler.supabase.com…`
2. `target: …:6543 · user postgres.<project-ref> · … · Supabase pooler (transaction mode) · TLS required` (no password is ever printed)
3. any `⚠` warnings about the connection string (fix them first)
4. `connected as postgres; organizations table reachable (0 row(s))` — the **preflight**: if it fails, nothing was changed
5. `History: 60 days, … requests` then `✔ Demo data ready`, listing `admin@locaga.demo` and the guest pages.

**All three connection values must be passed together.** Any variable missing from the command silently falls back to `.env.local` (your *local* stack). The seed now refuses to run if `DATABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL` point to different places or different projects.

**If it fails**, the seed prints the full error chain (with secrets masked) and a `→` hint. Copy that output (it contains no password) when asking for help.
Store the admin password in your password manager — it is the one you'll use in the demo.

**D3. Re-running later:** the seed is idempotent and also clears rate-limit counters (so limits left over from rehearsals don't block the live demo). Running it again resets the demo content (properties, services, admin account) to the initial state. It deletes and recreates the demo organization, so **every request and analytics event in production is wiped**. Do it on purpose only (e.g. the morning of the demo).

**D4. When the schema changes in a future milestone**, run `npx supabase db push --remote` again: it only applies new migration files. **Order matters: push the migration first, then deploy the code.** New code that reads a column the database doesn't have yet fails with a 500 on every page that uses it. Migrations here only ever *add* columns with defaults, so applying them before the code is deployed is safe: the old code simply ignores them.

| Milestone | Migration file | What it does |
|---|---|---|
| M2 | `…_init_schema.sql` | All tables + Row Level Security |
| M5 | `…_storage_media_bucket.sql` | Public `media` bucket for admin photo uploads (5 MB, images only) |
| M9 | `…_service_discounts.sql` | LOCAGA discount: `services.discount_bps`, and on requests the snapshot `discount_bps` + `estimated_list_amount_minor` (defaults only; existing rows stay valid) |
| M10 | `…_service_margins.sql` | LOCAGA margin: nullable `services.margin_bps` and the completion snapshot `service_requests.margin_bps` (additive; existing rows stay valid, margins start "not set") |
| M11 | `…_health_beauty_categories.sql` | Four new service categories (additive; existing rows don't change) |

**M11 order: push the migration, deploy the code, reseed, run `npm run test:prod`, then reseed again.** The tests look for the 10 new services, which exist in production only after the first reseed. The second reseed removes the visits the tests add. The version deployed before M11 has no texts for the new categories, so reseeding before the deploy would show guests broken labels.

If you run Part D **after** merging M5, `db push --remote` applies both at once. If you ran it before, run `npx supabase db push --remote` once more after merging M5. ✅ Done by the owner: both migrations applied and verified in the dashboard.

**D5. The QR codes encode `NEXT_PUBLIC_APP_URL`.** It must be `https://locaga-pass.vercel.app` (no trailing slash) in Vercel *before* you print welcome cards. Changing the domain later breaks printed cards.

---

## 6. Part E — Verify production ✅ Done

**Recommended first: move Vercel Functions next to the database.** Production currently runs in Frankfurt (`fra1`, seen in the `x-vercel-id` response header) while the database is in Ireland (`eu-west-1`). Every query crosses Europe; pages make several. Vercel → **Settings → Functions → Function Region → Dublin (`dub1`)** → **Redeploy**. Check afterwards: `curl -sI https://locaga-pass.vercel.app/p/k7m2q9xdpa | grep x-vercel-id` should show `::dub1::`.


| # | Open | Expected |
|---|---|---|
| 1 | `/api/health` | `{"status":"ok", "version": "<latest commit>"…}` |
| 2 | `/p/k7m2q9xdpa` **on your phone** | Océan apartment in your phone's language; Wi-Fi copy works; Help opens WhatsApp |
| 3 | `/p/k7m2q9xdpa/guide` | House rules, checkout steps, contacts you can tap to call |
| 4 | `/p/k7m2q9xdpa/services?category=car_rental` | Only Sandero + SUV; "Visite du souk" (draft) never appears |
| 5 | FR ↔ EN switch, then another page | The language stays |
| 6 | `/p/t4hz8n3wve` | Second property (Terrasse) |
| 7 | `/p/f9r2c6jmub` and `/p/zzzzzzzzzz` | Same "Page introuvable / Page not found" (404) |
| 8 | `/admin` | Redirects to `/login` |
| 9 | `/login` → `admin@locaga.demo` + your D2 password | Lands on `/admin`; sign out works |

Automated checks from your laptop (smoke + guest pages + accessibility; database/admin tests skip themselves):
```bash
npm run test:prod
```

### E1. Incident: security headers missing in production (2026-12-07) ✅ Resolved

**Symptom.** `npm run test:prod`: 15 passed, 1 skipped, 1 failed (`tests/e2e/smoke.spec.ts` security headers: `content-security-policy` is `undefined`). `curl -D -` on `/p/k7m2q9xdpa` and `/login` confirmed: `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` absent; only `Strict-Transport-Security` (which Vercel adds to every `*.vercel.app` response) present.

**Confirmed root cause: the header code was never deployed.** The headers are defined in `next.config.ts` (`async headers()`, added in M8), but M8 was still uncommitted on the laptop. Production runs `origin/main` = the M7 commit `dc3de79`, whose `next.config.ts` has no `headers()` (checked with `git show origin/main:next.config.ts`). Nothing else was involved:
- `proxy.ts` only sets `Cache-Control` and does not remove headers (and it doesn't run on `/p/…` at all);
- there is no `vercel.json` and no `middleware.ts` that could override headers;
- the header list has no environment condition. Only two values depend on the environment, and neither can remove a header: `'unsafe-eval'` is added in `next dev` only, and `upgrade-insecure-requests` only when `NEXT_PUBLIC_APP_URL` is `https://…`.

**Why the local tests passed and production failed.** `npm run test:e2e` builds and serves the **working tree** (uncommitted M8 included), while `npm run test:prod` tests what Vercel **deployed** (M7). The test was written together with the code it checks, so it can only pass in production once that code is deployed. The failure was the test doing its job.

**Fix.** No change to the policy was needed: deploy M8. The local production build (`npm run build && npm run start`) sends all five headers on `200` pages, the `307` `/admin` → `/login` redirect, the `404` page and `/api/health`. The headers are also compiled into `.next/routes-manifest.json`, which is what Vercel serves them from.

**Tests strengthened** (`tests/e2e/smoke.spec.ts`). The old "no CSP violations" test also passes when there is **no** policy at all, so three tests were added or extended:
1. **Headers:** checked on a page, `/login`, a 404 and an API route, with every key directive. A production policy must not contain `'unsafe-eval'`.
2. **Enforcement:** the test provokes a foreign image, an `<object>` and a form post to another site. It requires the browser to report `img-src`, `object-src` and `form-action` violations, and to send nothing to the foreign host.
3. **Clickjacking:** a fake third-party page tries to frame `/login`; the login form must not load inside it.

Negative control: run against the current production (M7, no headers), these tests fail 9/9; against the local production build they pass on all three browsers.

*Why eval isn't tested in the browser:* Playwright's `page.evaluate` goes through Chrome DevTools, which turns off the page's CSP eval check. An eval probe reported "allowed" even with the correct header, so it can't prove anything. The header assertion covers `'unsafe-eval'` instead.

**Verification after the redeploy.** All of these must pass before Part E can be ticked:
```bash
curl -s -D - -o /dev/null https://locaga-pass.vercel.app/login | grep -iE "content-security|x-frame|x-content-type|referrer-policy|permissions-policy|x-vercel-id"
#   → five security headers; CSP ends with "upgrade-insecure-requests"; x-vercel-id shows ::dub1:: once the region is switched
npm run test:prod     # expected: all pass except the DB-dependent skips
```
**Result after redeploying M8 (`925bf68`), 2026-12-07:**
- **`curl /login`:** all five headers present; the CSP ends with `upgrade-insecure-requests`; `x-vercel-id: cdg1::dub1::…`, so functions now run in Dublin, next to the database.
- **`npm run test:prod`:** 59 passed, 5 skipped, 0 failed.
  - Passed: the header, CSP enforcement and clickjacking tests on all three browsers.
  - Skipped, as expected: the page-view test, which needs the database (3), and the two staff accessibility tests, which need the admin password (2).
In the browser: guest page photos, the Wi-Fi copy, a service request, admin login, the photo upload and the analytics chart all still work (DevTools Console shows no "Refused to…" messages).

Checklist:
- [x] Supabase project created; sign-ups disabled (Part A)
- [x] Vercel production deployment is **Ready**; `/api/health` returns `ok` (Part B)
- [x] Node.js 24.x selected; function region close to the Supabase region
- [x] Environment variables added for Production + Preview; redeployed (Part C)
- [x] Tables created (`db push --remote`, both migrations verified)
- [x] Demo data seeded (Part D2)
- [x] Route table above checked on a real phone (Part E)
- [x] M8 deployed; security headers present in production; `npm run test:prod` fully green (E1)

---

## 7. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Repo not visible when importing in Vercel | Vercel GitHub App lacks access | "Adjust GitHub App Permissions" → grant access to the repo |
| Build fails: "Node.js version" / engines error | Vercel uses an older Node | Settings → General → Node.js Version → 24.x, then redeploy |
| Build fails on a type or lint error | Code issue that also fails locally | Run `npm run check` locally, fix, push again |
| Page works locally but env var is `undefined` on Vercel | Variable missing for that environment, or no redeploy after adding it | Add it for Production **and** Preview, then Redeploy |
| `password authentication failed` | Wrong DB password in `DATABASE_URL` (or `[YOUR-PASSWORD]` left in) | Supabase → Database → reset password → update `DATABASE_URL` → redeploy |
| `too many connections` / timeouts | Using direct connection (port 5432) instead of pooler | Use the **Transaction pooler** string (port **6543**) |
| Seed stops with `CONNECT_TIMEOUT` on port 6543, from your laptop | Port 6543 doesn't answer from your network | For the seed command only, use the same URL with port **5432** (session pooler). Keep 6543 in Vercel |
| `prepared statement … does not exist` | Transaction pooler doesn't support prepared statements | Already handled in our code (`prepare: false` in the DB client, M2); tell Claude if it appears |
| Site suddenly errors after days unused | Free Supabase project paused | Supabase dashboard → **Restore project**; wait ~1 min |
| `/p/…`, `/login`, `/admin` return 500 | Part C or D not done (missing env vars, or empty cloud database) | Check the Vercel env vars, redeploy, then run Part D |
| `supabase link` fails with "password authentication failed" | Wrong database password | Supabase → Database → Settings → reset the password, retry `link` |
| Seed says "Refusing to seed non-local database" | Safety guard | Add `SEED_ALLOW_REMOTE=1` and `SEED_DEMO_PASSWORD=…` as in D2 |
| Seed: `[28P01] password authentication failed` | Wrong DB password in `DATABASE_URL`, or `[YOUR-PASSWORD]` left in | Reset the DB password (Supabase → Database → Settings), URL-encode special characters (`@`→`%40`, `#`→`%23`, `/`→`%2F`), retry |
| Seed: `Tenant or user not found` | Pooler user isn't `postgres.<project-ref>`, or wrong region host | Copy the exact string from **Connect → Transaction pooler** |
| Seed: `DATABASE_URL is remote but NEXT_PUBLIC_SUPABASE_URL is local` | One of the three values wasn't passed (fell back to `.env.local`) | Pass `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the same command |
| Seed: `ETIMEDOUT` / `CONNECT_TIMEOUT` | Network/firewall, or paused project | Check the dashboard (Restore project), try another network |
| Seed: TLS/SSL error | Unusual network TLS interception | Append `?sslmode=require` to `DATABASE_URL` (or `?sslmode=disable` only as a last-resort test, never in Vercel) |
| Login says "Incorrect email or password" in production | Production password ≠ local demo password | Use the D2 password, or re-run D2 with a new `SEED_DEMO_PASSWORD` |
| `test:prod` fails on security headers; `curl` shows no `Content-Security-Policy` | The deployed commit predates the headers (local tests use the working tree, production uses what was pushed) | `git log origin/main -1`: push/merge the commit that changes `next.config.ts`, wait for **Ready**, re-run (see E1) |
| QR code opens wrong/old site | `NEXT_PUBLIC_APP_URL` wrong, or URL changed after printing | Fix the variable + redeploy; never change the domain after printing cards |

---

## 8. What NOT to do

- Don't enable "Allow new users to sign up" in Supabase.
- Don't use the Supabase **service role / secret key** in any client-side code or `NEXT_PUBLIC_` variable.
- Don't upload real guest data, passports or payment information. This is a demo.
- Don't rename the Vercel project or change the domain after QR cards are printed.
