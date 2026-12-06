# PRD — LOCAGA Pass (MVP)

## Problem
LOCAGA (conciergerie, Agadir) pays to acquire guests through Airbnb/Booking.com, but captures little of what those guests spend during their stay (cars, excursions, transfers). Staff also answer the same questions repeatedly (Wi-Fi, checkout, rules).

## Product
A mobile-first guest web app opened by scanning a QR code in each apartment. No app install, no guest account. It combines a digital apartment guide with a catalogue of LOCAGA services: LOCAGA Cars, AgadirVisit activities, airport transfers and home services. Guests send reservation **requests**. LOCAGA staff manage the catalogue, process requests and track sales in an admin dashboard. External providers need no account or interface.

## Personas
- **Guest** — international tourist on a phone, possibly on weak connectivity, FR or EN.
- **LOCAGA staff (admin)** — ops/management on desktop; manages content, processes requests, reads numbers.
- **Co-founders** — the demo audience; need to see business value.

## Objectives
1. Extra revenue per stay (completed service requests: cars, activities, transfers, home services).
2. Better guest experience (information in one place, FR/EN, easy WhatsApp support).
3. Fewer repetitive questions and centralised, trackable requests.
4. Foundation for a future SaaS and for LOCAGA's internal platform.

## MVP scope
**P0** — guest portal (guide, Wi-Fi, catalogue, request form, FR/EN); admin auth; properties + services management; QR codes + printable welcome card; request lifecycle with final sale amount; analytics from real data; HTTPS deployment; reproducible seed.
**P1 (time reallocated from the postponed partner system)** — guest request-status page; admin productivity (new-request indicator, WhatsApp hand-off templates, internal notes); richer analytics (funnel, by category/property, trends); complete loading/empty/error states; accessibility and performance pass; realistic demo history.
**P2 (roadmap only)** — AI concierge, PWA/offline, email notifications, per-property catalogues, staff role, ES/AR, multi-tenant onboarding.
**Postponed (product decision pending — do NOT build without explicit approval)** — external partner/affiliate system: partner or provider accounts and portals, coupon generation/redemption, merchant verification, affiliate commission calculation and settlement, cashback. Candidate models still under investigation: WhatsApp confirmation, receipt verification, POS integration, accountless validation links, prepaid vouchers, direct reservation referrals.
**Out of scope** — OTA/PMS/car-rental integrations, live availability, online payments, settlements, refunds, native apps, microservices.

## Key workflows & acceptance criteria
1. **Property + QR** — admin creates/publishes a property → unique QR → a real phone scanning it opens that property's page. Draft/unknown slugs return 404.
2. **Service request** — guest submits a request (no price sent by client) → reference shown with "not yet confirmed" → admin sees it, confirms/rejects, completes with a final amount → analytics update. Invalid transitions and invalid dates are rejected.
3. **Business performance** — dashboard shows visits, catalogue views, requests, confirmation and completion rates, gross sales volume by category and property, all computed from database rows and clearly labelled (sales volume ≠ revenue ≠ profit).

## Assumptions to verify with LOCAGA
Real prices and currency (AgadirVisit lists EUR), who fulfils each service and LOCAGA's margin per category, official brand assets, domain for QR codes, Airbnb/Booking off-platform rules, Moroccan data protection (law 09-08 / CNDP) before real guest data.
