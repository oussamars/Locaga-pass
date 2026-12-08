/**
 * Deterministic demo history (≈60 days) so the analytics dashboard tells a story:
 * growing visits, catalogue browsing, requests, and their outcomes.
 *
 * - Fixed PRNG seed → every reseed produces exactly the same numbers (repeatable demo).
 * - Fictional guests only: generic first names + fake phone numbers in a reserved
 *   UK drama range (+44 7700 900xxx). No real personal data.
 * - Dates are relative to "now", so the history always ends today.
 */
import { randomUUID } from "node:crypto";
import type { createDb } from "../src/db/client";
import { analyticsEvents, requestStatusEvents, serviceRequests } from "../src/db/schema";
import { estimateBreakdown } from "../src/lib/request-input";

type Tx = Parameters<Parameters<ReturnType<typeof createDb>["transaction"]>[0]>[0];
type SeedService = { id: string; category: "activity" | "car_rental" | "transfer" | "home_service"; priceFromMinor: number | null; priceUnit: "per_day" | "per_person" | "per_trip" | "flat" | "on_request"; discountBps: number; marginBps: number | null; status: string };

/** Same snapshot as a real request: the discounted estimate, the discount and the normal price. */
function estimateSnapshot(service: SeedService, input: { startDate: string; endDate: string | null; participants: number | null }) {
  const b = estimateBreakdown(service, input);
  return { estimatedAmountMinor: b?.final ?? null, estimatedListAmountMinor: b && b.discountBps > 0 ? b.list : null, discountBps: b?.discountBps ?? 0 };
}

export const HISTORY_DAYS = 60;
const DAY = 86_400_000;

/** mulberry32: tiny deterministic PRNG. */
function prng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/*
 * Demo rates, tuned so the default 30-day dashboard reads ≈ 450 visitors → ≈ 62 requests
 * → ≈ 46 completed, 35 % of requests for cars (owner's choice for the demo). They are FICTIONAL demo numbers, not
 * a forecast. Exact values move by a few units with the time of day the seed runs.
 */
const VISITORS_PER_DAY: [number, number] = [6, 15]; // per property, before growth/weekend
const VIEW_RATE = 0.45; // visitor opens a service
const REQUEST_RATE = 0.32; // service viewer sends a request
const COMPLETED_RATE = 0.915; // request older than a day that ends up completed
/** Share of requests that are car rentals (LOCAGA Cars is the core business). Exact, not random. */
const CAR_SHARE = 0.35;

const NAMES = ["Emma L.", "Lucas M.", "Sofia R.", "Noah B.", "Chloé D.", "Liam K.", "Inès A.", "Hugo P.", "Mia S.", "Adam T.", "Léa V.", "Yanis O.", "Olivia G.", "Elias F.", "Jade N."];

export async function seedHistory(tx: Tx, args: { organizationId: string; properties: Array<{ id: string; weight: number }>; services: SeedService[]; now?: number }) {
  // Three independent deterministic streams, so tuning one rate moves only its own number:
  // traffic (visitors and times), funnel (views and requests) and detail (what each request is).
  const random = prng(20261207);
  const funnel = prng(7_121_062);
  const detail = prng(42_2026);
  const pickWith = (rand: () => number) => <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)]!;
  const betweenWith = (rand: () => number) => (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const between = betweenWith(random);
  const pick = pickWith(detail);
  const betweenD = betweenWith(detail);
  const now = args.now ?? Date.now();
  const bookable = args.services.filter((s) => s.status === "published");
  // Popularity: activities and cars sell most.
  const weighted = bookable.flatMap((s) => Array(s.category === "activity" ? 4 : s.category === "car_rental" ? 3 : s.category === "transfer" ? 2 : 1).fill(s) as SeedService[]);

  // Requests follow a fixed schedule: request n is a car whenever floor((n+1)·35 %) steps up,
  // so exactly 35 % of requests are car rentals, spread evenly over the period.
  const cars = weighted.filter((s) => s.category === "car_rental");
  const others = weighted.filter((s) => s.category !== "car_rental");
  const mix = prng(35_2026);
  let requestCount = 0;
  const nextRequestService = () => {
    const n = requestCount++;
    const isCar = cars.length > 0 && Math.floor((n + 1) * CAR_SHARE) > Math.floor(n * CAR_SHARE);
    return pickWith(mix)(isCar ? cars : others);
  };

  const events: Array<typeof analyticsEvents.$inferInsert> = [];
  const requests: Array<typeof serviceRequests.$inferInsert & { id: string }> = [];
  const history: Array<typeof requestStatusEvents.$inferInsert> = [];
  let refCounter = 0;

  for (let daysAgo = HISTORY_DAYS - 1; daysAgo >= 0; daysAgo--) {
    const dayStart = now - daysAgo * DAY - (now % DAY); // UTC midnight of that day
    const growth = 0.45 + 0.55 * ((HISTORY_DAYS - daysAgo) / HISTORY_DAYS); // the product is "picking up"
    const weekend = new Date(dayStart).getUTCDay() % 6 === 0 ? 1.25 : 1;

    for (const property of args.properties) {
      const visitors = Math.round(property.weight * growth * weekend * between(...VISITORS_PER_DAY));
      for (let v = 0; v < visitors; v++) {
        const session = randomUUID();
        const t = dayStart + between(8, 22) * 3_600_000 + between(0, 59) * 60_000;
        if (t > now) continue;
        events.push({ organizationId: args.organizationId, propertyId: property.id, type: "page_view", anonSessionId: session, createdAt: new Date(t) });
        if (funnel() < VIEW_RATE) {
          const willRequest = funnel() < REQUEST_RATE;
          const service = willRequest ? nextRequestService() : pickWith(funnel)(weighted);
          events.push({ organizationId: args.organizationId, propertyId: property.id, type: "service_view", serviceId: service.id, anonSessionId: session, createdAt: new Date(t + 60_000) });
          if (willRequest) {
            const created = t + 3 * 60_000;
            const start = new Date(created + betweenD(1, 4) * DAY).toISOString().slice(0, 10);
            const end = service.category === "car_rental" ? new Date(Date.parse(start) + betweenD(1, 5) * DAY).toISOString().slice(0, 10) : null;
            const participants = service.category === "activity" ? betweenD(1, 4) : service.category === "transfer" ? betweenD(1, 4) : null;
            const snapshot = estimateSnapshot(service, { startDate: start, endDate: end, participants });
            const estimate = snapshot.estimatedAmountMinor;
            const ageDays = (now - created) / DAY;

            // Outcome depends on age: recent requests are still open.
            let status: "new" | "confirmed" | "completed" | "rejected" | "cancelled";
            const roll = detail();
            if (ageDays < 1) status = roll < 0.6 ? "new" : "confirmed";
            else if (ageDays < 2) status = roll < 0.1 ? "new" : roll < 0.4 ? "confirmed" : roll < 0.4 + COMPLETED_RATE * 0.6 ? "completed" : "rejected";
            else status = roll < COMPLETED_RATE ? "completed" : roll < COMPLETED_RATE + (1 - COMPLETED_RATE) / 2 ? "rejected" : "cancelled";

            const id = randomUUID();
            const confirmedAt = status === "confirmed" || status === "completed" || (status === "cancelled" && roll > 0.93) ? new Date(created + betweenD(1, 5) * 3_600_000) : null;
            const completedAt = status === "completed" ? new Date(Math.min(now - 3_600_000, Date.parse(end ?? start) + 18 * 3_600_000)) : null;
            const closedAt = status === "rejected" || status === "cancelled" ? new Date(created + betweenD(2, 30) * 3_600_000) : null;
            const finalAmount =
              status === "completed" ? (estimate !== null ? Math.round((estimate * (0.92 + detail() * 0.16)) / 1000) * 1000 : betweenD(15, 40) * 1000) : null;

            refCounter++;
            requests.push({
              id,
              reference: `REQ-D${String(refCounter).padStart(5, "0")}`, // "D" = demo history; real refs never contain 0/1
              organizationId: args.organizationId,
              propertyId: property.id,
              serviceId: service.id,
              status,
              guestName: pick(NAMES),
              guestPhone: `+447700900${String(betweenD(100, 999))}`,
              locale: detail() < 0.6 ? "fr" : "en",
              startDate: start,
              endDate: end,
              participants,
              ...snapshot,
              finalAmountMinor: finalAmount,
              marginBps: status === "completed" ? service.marginBps : null, // copied at completion, like the app does
              confirmedAt,
              completedAt,
              closedAt,
              createdAt: new Date(created),
              updatedAt: new Date(completedAt?.getTime() ?? closedAt?.getTime() ?? confirmedAt?.getTime() ?? created),
            });
            history.push({ requestId: id, fromStatus: null, toStatus: "new", createdAt: new Date(created) });
            if (confirmedAt) history.push({ requestId: id, fromStatus: "new", toStatus: "confirmed", createdAt: confirmedAt });
            if (completedAt) history.push({ requestId: id, fromStatus: "confirmed", toStatus: "completed", createdAt: completedAt, note: "Demo history" });
            if (closedAt) history.push({ requestId: id, fromStatus: confirmedAt ? "confirmed" : "new", toStatus: status as "rejected" | "cancelled", createdAt: closedAt });
            events.push({ organizationId: args.organizationId, propertyId: property.id, type: "request_submitted", serviceId: service.id, anonSessionId: session, createdAt: new Date(created) });
          }
        }
      }
    }
  }

  // A small, fixed "live pipeline" so the inbox always shows open work in the demo:
  // two new requests from this morning, two confirmed ones from yesterday.
  const pipeline: Array<{ hoursAgo: number; status: "new" | "confirmed" }> = [
    { hoursAgo: 2, status: "new" },
    { hoursAgo: 5, status: "new" },
    { hoursAgo: 26, status: "confirmed" },
    { hoursAgo: 31, status: "confirmed" },
  ];
  for (const [i, item] of pipeline.entries()) {
    const service = nextRequestService();
    const property = args.properties[i % args.properties.length]!;
    const created = now - item.hoursAgo * 3_600_000;
    const start = new Date(now + (i + 1) * DAY).toISOString().slice(0, 10);
    const end = service.category === "car_rental" ? new Date(Date.parse(start) + 3 * DAY).toISOString().slice(0, 10) : null;
    const participants = service.category === "activity" || service.category === "transfer" ? 2 : null;
    const id = randomUUID();
    const confirmedAt = item.status === "confirmed" ? new Date(created + 2 * 3_600_000) : null;
    refCounter++;
    requests.push({
      id,
      reference: `REQ-D${String(refCounter).padStart(5, "0")}`,
      organizationId: args.organizationId,
      propertyId: property.id,
      serviceId: service.id,
      status: item.status,
      guestName: NAMES[(i * 5) % NAMES.length]!,
      guestPhone: `+447700900${String(200 + i)}`,
      locale: i % 2 === 0 ? "fr" : "en",
      startDate: start,
      endDate: end,
      participants,
      ...estimateSnapshot(service, { startDate: start, endDate: end, participants }),
      confirmedAt,
      createdAt: new Date(created),
      updatedAt: new Date(confirmedAt?.getTime() ?? created),
    });
    history.push({ requestId: id, fromStatus: null, toStatus: "new", createdAt: new Date(created) });
    if (confirmedAt) history.push({ requestId: id, fromStatus: "new", toStatus: "confirmed", createdAt: confirmedAt });
  }

  // Insert in chunks (Postgres caps parameters per statement).
  const chunks = <T>(xs: T[], size = 500) => Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, (i + 1) * size));
  for (const c of chunks(events)) await tx.insert(analyticsEvents).values(c);
  for (const c of chunks(requests, 200)) await tx.insert(serviceRequests).values(c);
  for (const c of chunks(history)) await tx.insert(requestStatusEvents).values(c);
  return { events: events.length, requests: requests.length };
}
