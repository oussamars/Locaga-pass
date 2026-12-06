# PRD — LOCAGA Pass (MVP)

## Problem
LOCAGA (conciergerie, Agadir) pays to acquire guests through Airbnb/Booking.com, but captures little of what those guests spend during their stay (cars, excursions, transfers, restaurants). Staff also answer the same questions repeatedly (Wi-Fi, checkout, rules).

## Product
A mobile-first guest web app opened by scanning a QR code in each apartment. No app install, no guest account. It combines a digital apartment guide with a catalogue of LOCAGA services (LOCAGA Cars, AgadirVisit activities, airport transfers, home services) and exclusive partner offers. Behind it: an admin dashboard to manage properties, services and requests, measure revenue, and a lightweight merchant portal to redeem partner coupons and record commissions.

## Personas
- **Guest** — international tourist on a phone, possibly on weak connectivity, FR or EN.
- **LOCAGA admin** — ops/management staff on desktop; manages content, processes requests, reads numbers.
- **Partner merchant** — restaurant/spa/shop staff on a phone; validates coupons fast.
- **Co-founders** — the demo audience; need to see business value.

## Objectives
1. Extra revenue per stay (service requests completed, partner commissions).
2. Better guest experience (information in one place, FR/EN, easy WhatsApp support).
3. Fewer repetitive questions and centralised requests.
4. Foundation for a future SaaS / partner network / LOCAGA internal platform.

## MVP scope
**P0** — guest portal (guide, Wi-Fi, services, request form, FR/EN); admin auth; properties + services management; QR codes + printable welcome card; request lifecycle with final sale amount; analytics from real data; HTTPS deployment; reproducible seed.
**P1 (must-have for demo)** — partners & offers; stay codes; expiring single-use coupons; merchant portal with server-side discount/commission calculation and atomic redemption; commission receivable vs collected.
**P2 (roadmap only)** — AI concierge, PWA/offline, email notifications, per-property catalogues, staff role, ES/AR, settlement reports, multi-tenant onboarding.
**Out of scope** — OTA/PMS/car-rental integrations, live availability, online payments, settlements, refunds, native apps, microservices.

## Key workflows & acceptance criteria
1. **Property + QR** — admin creates/publishes a property → unique QR → a real phone scanning it opens that property's page. Draft/unknown slugs return 404.
2. **Service request** — guest submits a request (no price sent by client) → reference shown with "not yet confirmed" → admin sees it, confirms/rejects, completes with a final amount → analytics update. Invalid transitions and invalid dates are rejected.
3. **Partner coupon** — guest with a valid stay code claims an offer → unique coupon with expiry → merchant validates, enters bill amount → server computes discount and commission (500 MAD, 10%/10% → pays 450, commission 45) → redeem once; second attempt fails; admin sees receivable +45 MAD.
4. **Business performance** — dashboard shows visits, requests, completion, gross sales volume, commissions earned/collected — all computed from database rows, clearly labelled (sales volume ≠ profit).

## Assumptions to verify with LOCAGA
Real prices and currency (AgadirVisit lists EUR), who fulfils each service, partner commission terms, official brand assets, domain for QR codes, Airbnb/Booking off-platform rules, Moroccan data protection (law 09-08 / CNDP) before real guest data.
