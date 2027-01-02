# LOCAGA Pass: before real guests use it (production checklist)

The app at `https://locaga-pass.vercel.app` is a **demo build**:
- fictional apartments, prices and history;
- a demo admin account;
- a few security shortcuts that are acceptable for a demo (see ARCHITECTURE.md → "Accepted for the MVP").

This list is everything to do **before real guests scan a real QR code**. Work through it after LOCAGA says yes to the project. Nothing here is needed for the demo itself (that's [DEMO_GUIDE.md](DEMO_GUIDE.md)).

**Legend.** **Blocker** = must be done before going live. **Recommended** = do it soon after.

**Owner:**
- **LOCAGA**: a decision or information from the founders.
- **You**: an account, a setting or a manual task.
- **Claude**: a code change (ask for it as a milestone, with acceptance criteria).

---

## 1. Decisions to get from LOCAGA first

| ✓ | Item | Why it matters | Owner | Level |
|---|---|---|---|---|
| ☐ | **Final web address** (e.g. `pass.locaga.com`) | It is printed in every QR code. **Once cards are printed, it can never change.** | LOCAGA + You | Blocker |
| ☐ | **Which services are really sold**: real titles, descriptions, inclusions and "from" prices in MAD | Demo prices are invented and must not reach guests. | LOCAGA | Blocker |
| ☐ | **Who provides each service** (LOCAGA Cars, AgadirVisit, cleaning team, drivers) | Staff need to know who to call after confirming a request. | LOCAGA | Blocker |
| ☐ | **WhatsApp number(s)** guests write to (one for all, or one per apartment), and **opening hours** | Every "Aide" button and status page links to it. | LOCAGA | Blocker |
| ☐ | **Who answers requests**, and the target response time | The app collects requests; a person must confirm them. | LOCAGA | Blocker |
| ☐ | **Official logo file and real photos** (with the right to use them) | The current logo is recreated for the demo, and the photos are demo images. The 12 healthcare and beauty photos come from other businesses' websites, without permission (list in `public/demo/CREDITS.md`). | LOCAGA | Blocker |
| ☐ | Which **languages** (FR + EN today; ES/AR later?) | Adding a language is a code task plus translations. | LOCAGA | Recommended |
| ☐ | **LOCAGA discounts**: which services, which percentage, and who funds them (LOCAGA's margin or the provider) | Each service can show "−X % avec LOCAGA" with the normal price struck through; the demo values (10 % or 15 % on every priced service) are invented. | LOCAGA | Blocker if used |
| ☐ | **LOCAGA margin per service** (the share of what the guest pays that LOCAGA keeps) | Built: Services → "LOCAGA margin (%)", and earnings in Analytics. The demo seed uses the owner's figures by category (cars and home services 100 %, transfers 20 %, activities 10 %, healthcare 10 %, dental, medical aesthetics and beauty 15 %). Confirm them per service with LOCAGA; a new service starts as "not set". | LOCAGA | Recommended |
| ☐ | **Health & Beauty providers**: which clinics and salons agreed, their real prices, and what each appointment type means for them | The 10 services are fictional. Providers appear as "partenaire (démo)". Unpublish any service without a signed agreement. | LOCAGA | Blocker if used |
| ☐ | **Local guide**: LOCAGA's real restaurants and pharmacies | The demo entries marked "(démo)" are examples. Edit them in the admin under Local guide. | LOCAGA | Blocker |
| ☐ | **Exchange rates** for the approximate EUR and USD amounts | They are fixed in `src/lib/currency.ts` (31 December 2026). Decide who updates them and how often. | LOCAGA + Claude | Recommended |
| ☐ | **Emergency numbers** in the apartment guide (demo: 19 police, 15 ambulance) | The doctor's page sends guests to them. | LOCAGA | Blocker |
| ☐ | Partner / affiliate programme | **Postponed** on purpose. Don't start it without an explicit decision. | LOCAGA | Later |

## 2. Legal and privacy (Morocco)

Get these confirmed by someone qualified. The items below say what the app does today, so the lawyer or CNDP contact knows what to review.

| ✓ | Item | What the app does today | Owner | Level |
|---|---|---|---|---|
| ☐ | **CNDP declaration (law 09-08)** for processing guests' personal data | Stores the guest's name, WhatsApp number, optional email and notes, linked to their request | LOCAGA | Blocker |
| ☐ | **Privacy notice** shown on the request form (what is collected, why, how long, contact for deletion) | No notice yet | LOCAGA (text) + Claude (page + link) | Blocker |
| ☐ | **Retention period** for guest data (e.g. delete phone numbers N months after the stay) | Kept indefinitely | LOCAGA (decide) + Claude (automatic clean-up) | Blocker |
| ☐ | **Cookie information**. Cookies used: `lp_sid` (anonymous visit counting, 30 days), `lp_req` ("My requests" list, 90 days), `NEXT_LOCALE` (language), `lp_cur` (currency, 1 year), Supabase session (admins only). No advertising or third-party cookies. | Not explained to guests | LOCAGA (wording) + Claude | Blocker |
| ☐ | **"Request, not a booking" terms**: price is an estimate, confirmation on WhatsApp, payment on site, cancellation rules | Explained in the app, but no formal terms | LOCAGA | Recommended |
| ☐ | **Price-reduction announcements** (consumer protection, law 31-08): the struck-through "normal price" must be a price really charged. Confirm what the law requires (reference price, duration of the offer). | The app shows the catalogue price struck through next to the discounted price; there is no start/end date on a discount. | LOCAGA | Blocker if discounts are used |
| ☐ | **Advertising medical acts** (doctor, dental, medical aesthetics): whether LOCAGA may promote them, show prices, announce discounts, and earn a share of the fee | The app shows "from" prices and −5 % or −10 % on these services. To remove a discount or a price, edit the service in the admin. | LOCAGA + lawyer | Blocker if used |
| ☐ | **Health-related personal data**: a name linked to "Dental implants" or "Doctor" can count as health data under law 09-08 | Guests can't type medical details. The service name, the appointment type and the guest's contact details are stored together and visible to every admin. | LOCAGA + lawyer | Blocker if used |
| ☐ | **Airbnb / Booking rules** about offering services to guests outside their platforms | Not checked | LOCAGA | Recommended |
| ☐ | Invoices / VAT for services sold through the app | Not handled by the app (it records sales amounts only) | LOCAGA's accountant | Recommended |

## 3. Accounts and hosting

| ✓ | Item | Notes | Owner | Level |
|---|---|---|---|---|
| ☐ | **Separate production Supabase project** (keep the current one as the demo/test environment) | The demo seed **deletes and recreates demo data**. Never run it against real data. | You | Blocker |
| ☐ | **Supabase paid plan** on the production project | Free projects pause after about a week without activity, and backups are limited. Check current plans and prices. | LOCAGA (pays) + You | Blocker |
| ☐ | **Database backups** turned on, and one restore tested | Confirm what the chosen plan includes. | You | Blocker |
| ☐ | **Vercel plan suitable for commercial use** | Vercel's free Hobby plan is meant for non-commercial use. Check the current terms. | LOCAGA (pays) + You | Blocker |
| ☐ | **Domain** connected in Vercel (HTTPS is automatic) and `NEXT_PUBLIC_APP_URL` set to it | Before printing any card | You | Blocker |
| ☐ | Accounts owned by **LOCAGA** (or transferred), not only by your personal account | So the company keeps control | LOCAGA + You | Blocker |
| ☐ | Vercel Functions region next to the production database (today: Dublin `dub1` ↔ Supabase `eu-west-1`) | Same setup as now | You | Blocker |
| ☐ | **Error monitoring and uptime alerts** (e.g. Vercel's built-in monitoring, or a free uptime checker on `/api/health`) | Today nobody is alerted if the site goes down | You (+ Claude if code is needed) | Recommended |

## 4. Security hardening

| ✓ | Item | Why | Owner | Level |
|---|---|---|---|---|
| ☐ | **Real admin accounts**: one per staff member (no shared account), strong passwords | The demo has one shared `admin@locaga.demo` account | Claude (setup script) + You | Blocker |
| ☐ | **Delete the demo admin** and all demo data from production | Must not exist in production | You | Blocker |
| ☐ | **New secrets** for production: database password, `SUPABASE_SECRET_KEY`, `RATE_LIMIT_SALT` (`openssl rand -base64 32`); never reuse demo values | Demo values have been typed in terminals and seen during the build | You | Blocker |
| ☐ | Supabase: **sign-ups disabled** (as in Part A) | Nobody should be able to create an account themselves | You | Blocker |
| ☐ | **Two-factor login (MFA)** for admins | Admin accounts can see guests' phone numbers | Claude + You | Recommended |
| ☐ | **Rate-limit the request status page**, or make references longer | References are the guest's only key to their status page (no personal data shown) | Claude | Recommended |
| ☐ | **Nonce-based CSP** (remove `'unsafe-inline'` for scripts) | Stronger protection against injected scripts | Claude | Recommended |
| ☐ | Database TLS `verify-full` with Supabase's CA certificate | Today the connection is encrypted, but the server's certificate isn't verified | Claude + You | Recommended |
| ☐ | Staff role with fewer rights than admin (e.g. handles requests, can't edit services) | Only one role exists today | Claude | Optional |
| ☐ | `npm audit` and dependency updates before go-live | Routine | Claude | Recommended |

## 5. Code tasks needed for production (ask Claude, one milestone at a time)

1. **Production setup script**: creates LOCAGA's real organization and one admin account per staff member. It must never touch demo data, and must refuse to run without an explicit flag. **Blocker:** today only the demo seed can create accounts.
2. **Privacy notice + cookie information page**, linked from the request form and the footer (FR/EN), using LOCAGA's text. **Blocker.**
3. **Automatic deletion of guest personal data** after the agreed retention period (keep the anonymous sales figures). **Blocker.**
4. Replace the demo logo with the official file, and update DESIGN.md. **Blocker.**
5. Remove "(démo)" labels and the "Démonstration — données et prix fictifs" footer once data is real. **Blocker.**
6. Recommended: MFA, status-page rate limit, nonce CSP, TLS `verify-full`, monitoring (section 4).

## 6. Real content (in the admin, no code)

| ✓ | Item | Owner | Level |
|---|---|---|---|
| ☐ | Every real apartment: name, area, check-in/out times, Wi-Fi name + password, house rules, checkout steps, parking, appliances, emergency contacts (FR + EN) | LOCAGA + You | Blocker |
| ☐ | Real cover photos (taken in each apartment) | LOCAGA | Blocker |
| ☐ | Every real service, with real prices and the right price unit (per day / per person / per trip / flat / on request) | LOCAGA + You | Blocker |
| ☐ | Each apartment's guest page proofread **on a phone** in FR and EN | You | Blocker |
| ☐ | Each Wi-Fi QR code tested **in the apartment** | You | Blocker |

## 7. Staff readiness

| ✓ | Item | Owner | Level |
|---|---|---|---|
| ☐ | 30-minute training: inbox, WhatsApp button, Confirm / Reject / Cancel, **Complete with the real amount paid**, internal notes | You | Blocker |
| ☐ | Agreed rule for the **final amount**: always the amount the guest actually paid (guests see it as "Montant réglé") | LOCAGA | Blocker |
| ☐ | Who checks the inbox, and when (the admin page refreshes itself and shows a banner for new requests) | LOCAGA | Blocker |
| ☐ | What to do if the site is down: guests need another way to reach LOCAGA. The card prints the page address but **not** the WhatsApp number today; consider adding it (small Claude task) or keep it in the Airbnb welcome message | LOCAGA (+ Claude) | Recommended |

## 8. Final checks before go-live

| ✓ | Item | Owner |
|---|---|---|
| ☐ | `npm run check` and `npm run test:e2e` green on the release commit | You / Claude |
| ☐ | `E2E_BASE_URL=https://<final domain> npm run test:prod` green against production | You |
| ☐ | Real-device pass on iPhone Safari and Android Chrome (checklist in DEMO_GUIDE.md) | You |
| ☐ | One real test request per service type, then **deleted** from production | You |
| ☐ | Welcome cards printed **from production** (final domain in the QR), scanned in each apartment | You |
| ☐ | Backups confirmed, and monitoring alerts reaching a real person | You |

## 9. Go-live day

1. Freeze code changes (only fixes for blocking problems).
2. Put the printed cards in the apartments; scan each one on site.
3. Send one real request from an apartment and handle it end to end: confirm, complete, check that the guest sees "Montant réglé".
4. Watch the inbox and the error monitoring for the first days. Note every question guests ask on WhatsApp: they show what the guide is missing.

**Rollback:** in Vercel → Deployments, "Promote" the previous working deployment (takes a minute; database changes are not undone, so ship database migrations separately and carefully).
