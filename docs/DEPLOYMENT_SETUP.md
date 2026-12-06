# LOCAGA Pass — Cloud setup guide (Supabase + Vercel)

> **Context for an AI assistant helping with this guide:** LOCAGA Pass is a Next.js 16.5 (App Router, TypeScript, Node 24) web app in a GitHub repository. It uses **Supabase** (hosted PostgreSQL + Auth + Storage) as its backend and is deployed on **Vercel**. Database access is server-side only, through Drizzle ORM and a Postgres connection string. Local development already works with the Supabase CLI (`npm run db:start`). This guide sets up the **cloud** versions so that the app is reachable on a public HTTPS URL, which the in-apartment QR codes will point to. It is an MVP demo: no real customer data, no payments.

---

## 1. What these two services are (and why we need them)

### Supabase cloud — "the backend in the cloud"
- **What it is:** a hosted PostgreSQL database plus user authentication (logins) and file storage (images), managed for us.
- **Why we need it:** on your laptop, the database runs in Docker (`npm run db:start`). That only exists while your Mac is on. Phones scanning a QR code in an apartment need a database that is **always online**. Supabase cloud is that database.
- **What we use from it:**
  - **Postgres:** properties, services, guest requests, coupons, commissions…
  - **Auth:** admin and partner merchant logins (no public sign-up).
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

## 2. Part A — Create the Supabase cloud project (≈10 min)

1. Go to **https://supabase.com** → **Sign in** (GitHub login is easiest).
2. Click **New project**.
   - **Organization:** your personal org (create one if asked).
   - **Project name:** `locaga-pass`
   - **Database password:** click **Generate a password**, then **save it in a password manager now**. You need it for the connection string and it cannot be shown again (only reset).
   - **Region:** **West EU (Ireland)** or **Central EU (Frankfurt)**, the closest to Morocco.
   - **Plan:** Free.
3. Click **Create new project** and wait 1–2 minutes until the dashboard is ready.
4. **Disable public sign-ups** (only LOCAGA staff and partners get accounts, created by us):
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

## 3. Part B — Deploy on Vercel (≈10 min)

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
   - `https://<your-url>/design/coastal` → the guest mock-up (open it on your phone too)
6. **Settings to adjust once:**
   - **Settings → General → Node.js Version:** **24.x** (matches `.nvmrc`).
   - **Settings → Functions → Function Region:** choose the one closest to the Supabase region (e.g. **Paris `cdg1`** or **Frankfurt `fra1`** for an EU Supabase project). Database calls between distant regions add latency to every page.
7. **Send the production URL to Claude.** It goes into `NEXT_PUBLIC_APP_URL` and into the printed QR codes, so it must be stable. If LOCAGA later gives a subdomain such as `pass.locaga.com`, it is added under **Settings → Domains** **before** printing QR cards.

---

## 4. Part C — Connect Vercel to Supabase (at milestone M2)

1. Vercel → your project → **Settings → Environment Variables**.
2. Add each variable below for the **Production** and **Preview** environments:

| Key | Value |
|---|---|
| `NEXT_PUBLIC_APP_URL` | your production URL, e.g. `https://locaga-pass.vercel.app` (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL` | from Part A |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | from Part A |
| `SUPABASE_SECRET_KEY` | from Part A — mark as **Sensitive** |
| `DATABASE_URL` | transaction pooler string from Part A — mark as **Sensitive** |
| `STAY_SESSION_SECRET` | run `openssl rand -base64 32` in your terminal and paste the result — **Sensitive** |
| `RATE_LIMIT_SALT` | run `openssl rand -base64 32` again (a different value) — **Sensitive** |

3. **Redeploy:** Deployments → latest → **⋯ → Redeploy**. Environment variables only apply to new deployments.
4. In **Supabase → Authentication → URL Configuration**, set **Site URL** to the production URL.

**Golden rules for secrets**
- Never put a secret in a variable whose name starts with `NEXT_PUBLIC_`. Those values are sent to every browser.
- Never commit `.env.local` (already git-ignored) and never paste secret keys into chats, issues or screenshots.
- If a secret leaks: Supabase → API Keys → **roll/regenerate** the key (or reset the DB password), then update Vercel and redeploy.

---

## 5. Verify everything (checklist)

- [ ] Supabase project shows **Healthy** in the dashboard; sign-ups disabled.
- [ ] Vercel production deployment is **Ready**; `/api/health` returns `ok`.
- [ ] Node.js 24.x selected; function region close to Supabase region.
- [ ] Production URL sent to Claude.
- [ ] (M2) Environment variables added for Production + Preview; redeployed.
- [ ] (M2) Smoke test from your laptop: `E2E_BASE_URL=https://<your-url> npm run test:e2e -- tests/e2e/smoke.spec.ts`

---

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Repo not visible when importing in Vercel | Vercel GitHub App lacks access | "Adjust GitHub App Permissions" → grant access to the repo |
| Build fails: "Node.js version" / engines error | Vercel uses an older Node | Settings → General → Node.js Version → 24.x, then redeploy |
| Build fails on a type or lint error | Code issue that also fails locally | Run `npm run check` locally, fix, push again |
| Page works locally but env var is `undefined` on Vercel | Variable missing for that environment, or no redeploy after adding it | Add it for Production **and** Preview, then Redeploy |
| `password authentication failed` | Wrong DB password in `DATABASE_URL` (or `[YOUR-PASSWORD]` left in) | Supabase → Database → reset password → update `DATABASE_URL` → redeploy |
| `too many connections` / timeouts | Using direct connection (port 5432) instead of pooler | Use the **Transaction pooler** string (port **6543**) |
| `prepared statement … does not exist` | Transaction pooler doesn't support prepared statements | Already handled in our code (`prepare: false` in the DB client, M2); tell Claude if it appears |
| Site suddenly errors after days unused | Free Supabase project paused | Supabase dashboard → **Restore project**; wait ~1 min |
| QR code opens wrong/old site | `NEXT_PUBLIC_APP_URL` wrong, or URL changed after printing | Fix the variable + redeploy; never change the domain after printing cards |

---

## 7. What NOT to do

- Don't enable "Allow new users to sign up" in Supabase.
- Don't use the Supabase **service role / secret key** in any client-side code or `NEXT_PUBLIC_` variable.
- Don't upload real guest data, passports or payment information. This is a demo.
- Don't rename the Vercel project or change the domain after QR cards are printed.
