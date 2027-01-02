# LOCAGA Pass: demo guide

The goal of the meeting is for the founders to **use it themselves** (scan, request, see it arrive live) and leave convinced that it:
- turns the stays they already sell into extra sales;
- saves staff time;
- gives them numbers they don't have today.

All data is fictional. Say so if asked, never present it as real.

---

## 1. Links and accounts

| What | Where |
|---|---|
| Guest page: Appartement Océan (main demo) | https://locaga-pass.vercel.app/p/k7m2q9xdpa |
| Guest page: Terrasse | https://locaga-pass.vercel.app/p/t4hz8n3wve |
| Draft apartment (shows "page not found", proves drafts are hidden) | https://locaga-pass.vercel.app/p/f9r2c6jmub |
| Admin | https://locaga-pass.vercel.app/login: `admin@locaga.demo` + your production password (Part D2, in your password manager) |
| Welcome card to print | Admin → Properties → Appartement Océan → **Print welcome card** |
| Support WhatsApp used in the app | +212 665 663 351 |
| Health check | https://locaga-pass.vercel.app/api/health (shows `"status":"ok"` and the deployed version) |

---

## 2. Preparation timeline

### Two days before
- [ ] **Real-device pass** (section 6) on an iPhone (Safari) **and** an Android phone (Chrome). Report anything odd to Claude with a screenshot; there is still time to fix it.
- [ ] **Print 2 welcome cards**: A6, **100 % scale** (not "fit to page"). Scan **both** QR codes (page and Wi-Fi) with both phones.

### The day before
- [ ] **Reset production to a clean state** (commands in section 3).
- [ ] **Record the backup videos**, *after* the reset:
  ```bash
  cd ~/Developer/Locaga-pass && nvm use
  DEMO_ADMIN_PASSWORD='<production admin password>' npm run demo:video
  ```
  - Videos go to `demo-video/`.
  - **Watch both of them.** They are `.webm` files: QuickTime can't play them, so drag them into a Chrome tab.
  - The recording creates one request named "Démo Vidéo"; the morning reset removes it.
- [ ] **Two timed rehearsals** of the script (section 4), the second one without notes.
- [ ] Charge the laptop, your phone, and a power bank. Make sure your phone's hotspot works.

### The morning of the demo
- [ ] `npm run test:prod`: everything must pass (5 skips are normal). Run it **before** the reset, because its page visits are counted as visitors. Exception: when a release adds demo services, reset first so the tests can find them, run the tests, then reset again.
- [ ] Reset production again (section 3). This removes rehearsal requests, test visits and rate limits.
- [ ] Don't run `test:prod` again after the reset.
- [ ] Open https://locaga-pass.vercel.app/p/k7m2q9xdpa on your phone **once**. This wakes the servers, so the founders' first scan is fast.

### 30 minutes before, in the room
- [ ] Connect the laptop to the venue Wi-Fi (or your hotspot) and check https://locaga-pass.vercel.app/api/health.
- [ ] Laptop, signed in to the admin, with these tabs in order:
  1. `/admin/requests` (the inbox, where the live banner appears)
  2. `/admin/analytics`
  3. `/admin/properties`
- [ ] Your phone: the Océan guest page open, as a backup.
- [ ] The printed cards on the table, face down.
- [ ] The backup videos ready in Chrome tabs (not playing).
- [ ] Notifications off on the laptop (Do Not Disturb), and screen brightness up.

---

## 3. Reset production to a clean state

```bash
cd ~/Developer/Locaga-pass && nvm use
DATABASE_URL="<transaction pooler URL>" NEXT_PUBLIC_SUPABASE_URL="https://<ref>.supabase.co" \
SUPABASE_SECRET_KEY="<sb_secret_…>" SEED_ALLOW_REMOTE=1 SEED_DEMO_PASSWORD="<admin password>" \
npm run db:seed
```

**If it stops with `CONNECT_TIMEOUT` on port 6543**, nothing was changed. Run it again with the same `DATABASE_URL`, replacing `:6543` with `:5432`.

**Check the result** in Analytics, last 30 days: about 405 to 480 visitors, 69 to 80 requests, 52 to 58 completed. The figures move with the day and hour of the reset. If visitors are far above that, `test:prod` ran after the reset: reset again.

The reset:
- restores the 60-day demo history;
- removes every rehearsal or test request and any apartment created during rehearsals;
- **clears rate limits**: several phones on one Wi-Fi share an address, and too many requests in 10 minutes trigger "Trop de demandes".

The values come from Part D2 of [DEPLOYMENT_SETUP.md](DEPLOYMENT_SETUP.md). Never paste them anywhere else.

---

## 4. The script (≈ 12 minutes)

Rule of thumb: **they hold the phone, you drive the laptop.** Let silence happen while they explore. Don't narrate every tap.

### Step 1: The problem (1 min). Verbal, no screen
> "LOCAGA already pays to bring every guest in, through Airbnb and Booking. During the stay, those guests spend money in Agadir on cars, excursions and transfers, and most of it goes elsewhere. Meanwhile your team answers the same questions every day: Wi-Fi, checkout, parking."

### Step 2: The guest arrives (2 min)
- **Do:** hand a founder a printed card and ask them to scan the QR with **their own phone**.
- **Point out:**
  - just under the apartment photo, the terracotta button **"Jusqu'à −15 % sur une sélection d'expériences"** (the percentage is calculated from the discounts set in the admin);
  - no app to install;
  - it opens in their phone's language (FR/EN), and the switch is top right;
  - **Copier le mot de passe** copies the Wi-Fi password;
  - the **second QR** on the card joins the Wi-Fi without typing, even with no mobile data;
  - **Guide**: house rules, checkout steps, emergency numbers that call when tapped;
  - right under the essentials, **LOCAGA Cars** comes first, each with its "−X % avec LOCAGA" price.
- **Say:** "This replaces the PDF guide and the repeated WhatsApp questions. And the first thing the guest sees after the Wi-Fi is your main business: car rental."

### Step 3: The guest asks for a service (2 min)
- **Do, on their phone:**
  1. Home → scroll past **LOCAGA Cars** (shown first: it's LOCAGA's main service) → **Vivez Agadir autrement** → *Dromadaires au coucher du soleil*.
  2. Tap **Choisir une date**, pick a time of day, 2 people, any name, a WhatsApp number.
  3. **Envoyer**.
- **Point out:**
  - the **LOCAGA discount**: "−10 % avec LOCAGA" on the card, ~~380~~ **342 MAD** per person, and while filling the form, "vous économisez 76 MAD";
  - the price is an **estimate** (~~760~~ **684 MAD** for 2), calculated by the server, with "Prix final confirmé sur WhatsApp";
  - they get a **reference** and a status page.
- **Say:**
  - "A request in 30 seconds, no account. It's a request, not a booking: LOCAGA confirms on WhatsApp, exactly as you work today."
  - "The discount is set per service by your team in the admin, and shown everywhere automatically: a reason to book through LOCAGA rather than elsewhere."

### Step 4: It arrives live (2 min)
- **Do, on the laptop:**
  1. Click the inbox tab. The **"1 new request just arrived"** banner appears and the tab title shows "(n)". It updates on its own every 30 s, or immediately when you click back into the tab.
  2. Open the request, then **Message on WhatsApp**: a message pre-written in the guest's language opens (don't send it).
  3. **Confirm**.
- **Say:** "Every request lands in one inbox, live. One click answers the guest in their language. Every step is recorded."

### Step 5: Done, and the guest sees it (1 min)
- **Do:**
  1. On the laptop, **Complete…** → type the final amount (e.g. **684**) → **Mark as completed**.
  2. Ask the founder to open **Demandes** in their phone's bottom bar: the request shows **Terminée**.
  3. Open it: **Montant réglé 684 MAD** has replaced the estimate.
- **Say:** "The sale is recorded with what the guest really paid. The guest can follow all their requests, even after closing the page, without an account."

### Step 6: The numbers (2 min)
- **Do:** open the **Analytics** tab and show:
  - 30 days of visitors, requests and completed sales;
  - the guest journey (visit → service viewed → request → completed);
  - sales by category and by apartment.
- **Say:**
  - "These figures are calculated from activity, not typed in. Today it's demo history; with real guests, this is your data."
  - "Sales volume is labelled as sales, not profit."
  - "It answers: which apartments sell, which services sell, and where guests drop off."

### Optional (30 s), if they ask about the discount
In the admin: **Services → Sunset camel ride → LOCAGA discount (%)** → change 10 to 15 → **Save changes**. Ask the founder to reload the service on their phone: the badge and prices update immediately. Set it back to 10 afterwards (or reset in the morning).

### Optional (1 min): Healthcare and Beauty
- **Do, on their phone:** Home → **Santé** → **Voir les soins** → *Blanchiment dentaire*.
- **Point out:**
  - healthcare and beauty are separate, each with its own card and services;
  - the notice: the price is indicative, and the dentist confirms the treatment and the final price;
  - the form asks for the type of appointment, the time and the language. It has no message field, so guests don't send medical details.
- **Say:** "Your team gets one line to read to the clinic's receptionist. The clinics shown here are fictional: you choose the partners."
- **Don't say** that a clinic has agreed, or that a price is real.

### Optional (1 min): currency and local guide
- **Do, on their phone:**
  1. Top right, change **MAD** to **EUR**: an approximate euro amount appears next to each price.
  2. **Guide** → **Nos bonnes adresses** → open a beach in the map.
- **Do, on the laptop:** **Services** → search "jet" → switch it to **Hidden**. Reload the catalogue on the phone: it is gone. Switch it back.
- **Say** that restaurants and pharmacies marked "(démo)" are examples for LOCAGA to replace.

### Step 7: Adding an apartment (1 min)
- **Do:**
  1. **Properties → New property**: name, area, Wi-Fi, status **Published** → **Create property**.
  2. The QR code appears: scan it with your phone, and the new apartment's page opens.
- **Say:** "Your team adds an apartment in two minutes, without a developer. The printed QR never changes, even when the content does."

### Step 8: What's next (1 min). Verbal
> "Next: your real services and prices, connecting it to your future management platform, more languages. And it's built for several companies, so it could also be offered to other conciergeries. Partner and affiliate models are deliberately left for later, once we know which model fits Morocco."

Then stop and ask: **"What would you want to see first with real guests?"** Write down the answers.

---

## 5. Questions to prepare for (honest answers)

| Question | Answer |
|---|---|
| *Is it secure?* | For an MVP, yes:<br>• guests have no accounts, and there are no online payments;<br>• the admin is protected on the server;<br>• the database can't be read from a browser;<br>• requests are rate-limited, and security headers are in place;<br>• automated security and accessibility tests run on every change.<br>Before real guests, there's a short hardening list (two-factor login for admins, a privacy notice). |
| *Are these real numbers?* | No. They come from a fictional 60-day history, clearly labelled as a demo. |
| *Can guests pay online?* | Not in the MVP, on purpose: request → WhatsApp confirmation → payment on site matches how LOCAGA works today. Online payment can come later. |
| *Who pays for the discount?* | LOCAGA decides per service. It can come out of LOCAGA's margin or be negotiated with the provider. The app only shows it; it doesn't decide it. |
| *Is "−10 %" allowed legally?* | The struck-through price must be the real normal price. Check the rules on announcing price reductions before using it with real guests (see the production checklist). |
| *Do you see our margin?* | Yes, once you enter it. Each service has a "LOCAGA margin (%)" (internal, never shown to guests). Analytics → **LOCAGA earnings** then shows, per service, what guests paid × your margin. The demo uses your margins by category: 100 % for cars and home services, 20 % for transfers, 10 % for activities and healthcare, 15 % for dental, medical aesthetics and beauty. Each one can be changed per service. |
| *Which clinics do you work with?* | None yet. The healthcare and beauty services are fictional examples. LOCAGA chooses the partners, and staff enter their real prices in the admin. |
| *Can we advertise medical treatments and discounts?* | This needs a lawyer's answer before real guests see it. It is in the production checklist. Discounts can be removed per service in the admin. |
| *Do you store medical information?* | Guests can't type any. The app does store which service they asked for, with their name and WhatsApp number, so the privacy review must cover it. |
| *What does it cost to run?* | Today: free plans. With real guests: the paid entry plans of Vercel and Supabase, plus a domain. Check current prices before quoting a figure. |
| *How long to go live?* | It depends on your real content and the legal points (privacy notice, CNDP). The list is ready (PRODUCTION_CHECKLIST.md). Give an estimate only after reviewing it with them. |
| *Can it work for other conciergeries?* | Yes: every record belongs to a company, so several companies can use the same app separately. |
| *What if the guest's phone language is Arabic or Spanish?* | Today it falls back to French; the guest can switch to English. More languages are a planned addition. |

---

## 6. Real-device checklist (iPhone Safari + Android Chrome)

- [ ] The printed QR opens the right apartment; the Wi-Fi QR offers to join the network.
- [ ] FR/EN switch, then move between pages: the language stays.
- [ ] "Copier le mot de passe" copies; WhatsApp buttons open WhatsApp with the message already typed.
- [ ] Request form:
  - the date picker works;
  - the people stepper works;
  - the keyboard is right (phone keypad for WhatsApp);
  - sending opens the status page.
- [ ] Close the browser and scan again: the **Demandes** tab lists the request with its status, and home shows the "Vos demandes" card.
- [ ] Complete the request in the admin, then reload on the phone: **Terminée** and **Montant réglé**.
- [ ] No sideways scrolling; the bottom bar isn't hidden behind the iPhone's home bar.
- [ ] Emergency numbers in the guide start a call.

---

## 7. If something goes wrong

| Problem | What to do |
|---|---|
| Venue Wi-Fi down | Switch the laptop to your phone's hotspot. The app is light. |
| The site doesn't load | Check `/api/health`. If it's down, play the backup videos (`demo-video/1-guest-iphone.webm`, then `2-admin-laptop.webm`, in Chrome) and narrate the same script. |
| A founder's phone can't scan | Use your phone, or type the short address printed under the QR on the card. |
| "Trop de demandes" on the request form | Many phones on one Wi-Fi share an address. Switch that phone to mobile data; after the meeting, reset (section 3). |
| The banner doesn't appear on the laptop | Click inside the inbox tab (that refreshes it immediately), or reload the page. The request is there either way. |
| Admin login refused | Use the password from your password manager (production differs from the local one). If it's lost, reset with a new `SEED_DEMO_PASSWORD` (section 3). |
| Something looks wrong on screen | Say "this is an MVP, noted" and move on. Fix it with Claude after the meeting. |

---

## 8. After the meeting

1. Write down, the same day:
   - what they liked;
   - what they asked for;
   - which questions you couldn't answer;
   - any decision on the points in PRODUCTION_CHECKLIST.md section 1.
2. Reset production (section 3) so the demo stays clean for the next showing.
3. Bring the notes to Claude: the next milestone is scoped from what the founders asked for.
