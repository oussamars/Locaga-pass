# Design — LOCAGA Pass

> Status: **Approved (M1).** Direction A "Coastal" with traveller refinements. Implemented in M3 as the real guest portal (`/p/[slug]`); the static `/design` mocks were removed.

## Brand inputs (found on locaga.com)
LOCAGA's site defines its own tokens: navy `#083652` / `#0b4a70`, deep `#061c2b`, ink `#0d2231`, muted `#5b6872`, gold `#b08a52` / `#c9a36b`, sand `#dfcdae` / `#f3eee6`, paper `#faf8f4`. Fonts: Cormorant Garamond (display serif) + Metropolis/Manrope (sans). 24 px radius.
Logo: building pair + sun disc, "LOCAGA", "Agence immobilière & conciergerie". **`src/components/brand/locaga-logo.tsx` is recreated for the demo; replace it with the official vector file when LOCAGA provides one.**
Sportium (owner's previous project): dark charcoal `#15181c`, lime `#a3e635`, Sora + Plus Jakarta Sans.

## Options
| | A — Coastal | B — Night |
|---|---|---|
| Mood | Premium hospitality, light, editorial | Modern app, dark, energetic |
| Surfaces | Paper / white / sand | Deep navy layers |
| Action colour | LOCAGA navy | Sportium lime |
| Display / body | Cormorant Garamond / Manrope | Sora / Plus Jakarta Sans |
| Brand fit | Matches locaga.com directly | Sportium feel, LOCAGA navy base |

**Decision: A (approved).** B was dropped and its tokens removed. It continues the LOCAGA website, so guests and founders see one brand, and it reads as hospitality rather than sports or tech. Admin uses the same tokens; the admin mock-up looks good in both themes.

Tokens live in `src/app/globals.css`: LOCAGA palette → shadcn/ui standard tokens (`background`, `primary`, `muted-foreground`…) used by admin components, plus guest-portal extras (`surface`, `line`, `sunset`, `whatsapp`, `hero-overlay`). Components never use raw brand colours. Text/background pairs are verified for WCAG AA (≥ 4.5:1) in `tests/unit/design-contrast.test.ts`.

## Guest portal structure (mobile, 375–430 px)
Home:
1. Hero: property photo, logo, currency (MAD, EUR, USD) and FR/EN, stay-dates chip, "Bienvenue à Agadir", property + area
2. Essentials card: Wi-Fi + copy, check-in/out, link to the apartment guide (all on the first screen)
3. Experiences (AgadirVisit): featured full-photo card ("Coup de cœur", sunset badge) + rail of photo cards
4. "Comment ça marche": 3 steps + reassurance (no commitment, no online payment)
5. Cars (LOCAGA Cars): 2-column cards with seats / gearbox / A/C + "Demander"
6. In-stay services list: airport transfer, cleaning, late check-out
7. "Votre appartement" photo mosaic + key facts
   - After the services list: two navy cards side by side, "Santé" and "Beauté" (photo, one line, "Voir les soins").
8. ~~Partner offer panel~~ — removed (partner system postponed); the slot can host a "Bon à savoir" local-tips card
   - "Santé" and "Beauté": two full-width cards, one under the other, with a 16:11 photo. A link card to the local guide sits above "Votre appartement".
   - Guide page: the "Nos bonnes adresses" card has a 16:9 photo on top and a sand background. Each place on its page can have a 16:10 photo.
9. Bottom tab bar: Accueil · Guide · Expériences · Services · Aide (WhatsApp)

Service detail: hero photo + back, fact chips, description + inclusions, request form (date, people stepper, name, WhatsApp, message), "request ≠ reservation" note, fixed bottom bar with live estimate + "Envoyer".

Catalogue: one row of category chips. "Santé" opens a second row of outlined chips for its three categories. "Beauté" has no second row. "Tout" lists the cars first, then a fixed mix of all other services.

Service page, fixed bar: the button says "Choisir une date" until the form is on screen, then "Envoyer". "Vous aimerez aussi" shows up to 3 services after the form and on the request page.

Prices: MAD is always the main amount. With EUR or USD chosen, a smaller "≈ 31 €" follows it.

Medical consultation page: blue `info-soft` notice (indicative price, the practitioner decides), "Demander un rendez-vous", three selects instead of the message field.

Landing-page principles applied: one primary action per card with a specific label, reassurance next to request CTAs, 3-step "how it works", no invented ratings or counts, thumb-reachable fixed CTA.

## Rules
- Tap targets ≥ 44–48 px, body text ≥ 16 px, one primary action per card, specific button labels (never "Explore"/"Learn more").
- Gold is decorative only; gold text uses `accent-ink`.
- Photos: in `public/demo/`; source/licence of each must be listed in `public/demo/CREDITS.md` before the demo. Low-res files (`car-compact`, `agadir-beach`, `property-taghazout-terrace`) only at small sizes.
- Text over photos uses the `--hero-overlay` gradient (70% deep navy), verified ≥ 4.5:1 even on a white photo.
- No invented proof or statistics; all prices labelled as demo prices.
- Admin: English, tables + status badges (new = blue, confirmed = amber, completed = green, rejected/cancelled = grey), money in `tabular-nums`, "Sales (gross)" is never labelled profit.

## Admin look (design pass after M9)
- Navy sidebar (`rail` → `rail-deep` gradient), white logo, gold `ADMIN` chip; inactive links `rail-ink`, the active one white on white/10 with a gold marker; user and Sign out at the bottom (top bar on small screens).
- Every panel uses the `admin-card` utility (16 px corners, soft navy shadow). Page titles Cormorant 4xl, card titles Cormorant xl.
- Status and publish badges use the `info` / `warning` / `success` / `neutral` tokens (soft background + same-hue ink, with a dot). No raw Tailwind palette colours in admin code.
- Overview: KPI tiles with a tinted icon; the sales tile is the navy "hero". Tables: tinted header row with small uppercase labels, references as chips.
- Login: split screen with a navy-tinted demo photo (desktop), form card on paper.
- Content area: warm sand band across the top with a soft gold "sun" (the logo's sun disc). Overview opens with a navy welcome banner; KPI tiles are tinted in their status hue (blue / gold / green) and the sales tile is sand-gold.
- Tables have a navy header row (like the sidebar) and light zebra rows. Request detail: the guest card is navy; estimate (sand) and final amount (green) sit in tinted panels. Services: one compact table with search, two filters and a publish switch per row. It becomes stacked rows when the list is narrower than 896 px.
- Analytics colour rule: **blue = guests and requests, gold = money (MAD)**. `--chart-money` `#b07a2a` is LOCAGA gold darkened until it passes the dataviz checks next to `--chart-1` (`validate_palette.js`, light mode, white surface). Each chart still uses one hue.
- Forms (`src/components/admin/form-field.tsx`):
  - each `FormSection` has a sand header strip with a navy icon badge;
  - labels ending in "(FR)" / "(EN)" show a blue FR or gold EN tag, with the parentheses kept for screen readers, so the accessible name is unchanged;
  - fields have a warm background, a gold hover and turn white on focus;
  - `SelectField` adds the brand arrow, `CheckCard` turns checkboxes into option cards, and `WithSuffix` shows units (MAD, %);
  - `SaveBar` is a floating navy bar with a gold Save button.
- The property page's QR panel has a navy header, with the QR on a white tile so it always scans.
- Every admin text/background pair is in `tests/unit/design-contrast.test.ts` (WCAG AA).
