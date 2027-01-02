import "server-only";
import { and, asc, count, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { Database } from "@/db/client";
import { properties, requestStatusEvents, serviceRequests, services } from "@/db/schema";
import { isAppointmentSummary } from "@/lib/appointment";
import { newRequestReference, normalizeCode } from "@/lib/codes";
import { assertMinorAmount } from "@/lib/money";
import { isRequestReference, MY_REQUESTS_MAX } from "@/lib/my-requests";
import { estimateBreakdown, type RequestInput } from "@/lib/request-input";
import { canTransition, type RequestStatus } from "@/lib/request-status";

/**
 * Service request lifecycle.
 * - Creation: the server resolves property + service (published, same org) and
 *   computes the estimate from the catalogue. Nothing price-related comes from the client.
 * - Transitions: state machine + conditional UPDATE (WHERE status = current) inside a
 *   transaction with the history event, so concurrent clicks can't both succeed.
 * - All timestamps come from the DATABASE clock (now()), never the app server's, so
 *   the history order is consistent even when server clocks drift.
 */

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === UNIQUE_VIOLATION || e?.cause?.code === UNIQUE_VIOLATION;
}

export async function createServiceRequest(
  db: Database,
  args: {
    organizationId: string;
    propertyId: string;
    service: { id: string; priceFromMinor: number | null; priceUnit: "per_day" | "per_person" | "per_trip" | "flat" | "on_request"; discountBps: number };
    input: RequestInput;
    locale: "fr" | "en";
  },
): Promise<{ id: string; reference: string }> {
  // Estimate and discount come from the CATALOGUE row loaded by the server, and are
  // snapshotted on the request: changing the discount later doesn't change what this
  // guest was shown.
  const estimate = estimateBreakdown(args.service, args.input);
  const discountBps = estimate && estimate.discountBps > 0 ? estimate.discountBps : 0;
  // References are random (6 chars from 31 symbols); retry on the rare collision.
  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = newRequestReference();
    try {
      return await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(serviceRequests)
          .values({
            reference,
            organizationId: args.organizationId,
            propertyId: args.propertyId,
            serviceId: args.service.id,
            guestName: args.input.guestName,
            guestPhone: args.input.guestPhone,
            guestEmail: args.input.guestEmail,
            locale: args.locale,
            startDate: args.input.startDate,
            endDate: args.input.endDate,
            participants: args.input.participants,
            notes: args.input.notes,
            preferredTime: args.input.preferredTime,
            transferDirection: args.input.transferDirection,
            flightNumber: args.input.flightNumber,
            flightTime: args.input.flightTime,
            estimatedAmountMinor: estimate?.final ?? null,
            discountBps,
            estimatedListAmountMinor: discountBps > 0 ? estimate!.list : null,
          })
          .returning({ id: serviceRequests.id, reference: serviceRequests.reference });
        await tx.insert(requestStatusEvents).values({ requestId: row!.id, fromStatus: null, toStatus: "new" });
        return row!;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new Error("Could not allocate a unique request reference");
}

/**
 * What a guest may see about a request: no personal data (no name, phone, email, notes,
 * final amount or staff notes). Shared by the status page and the "My requests" list.
 * The preferred time and the flight are included so guests can check what they sent: like
 * the date, they describe the trip, not who travels (a flight number is public information
 * and doesn't identify a passenger), and the page still needs the random reference.
 */
const publicRequestColumns = {
  reference: serviceRequests.reference,
  status: serviceRequests.status,
  startDate: serviceRequests.startDate,
  endDate: serviceRequests.endDate,
  participants: serviceRequests.participants,
  preferredTime: serviceRequests.preferredTime,
  transferDirection: serviceRequests.transferDirection,
  flightNumber: serviceRequests.flightNumber,
  flightTime: serviceRequests.flightTime,
  estimatedAmountMinor: serviceRequests.estimatedAmountMinor,
  discountBps: serviceRequests.discountBps,
  estimatedListAmountMinor: serviceRequests.estimatedListAmountMinor,
  createdAt: serviceRequests.createdAt,
  serviceId: services.id,
  serviceTitle: services.title,
  serviceCategory: services.category,
  serviceImage: services.image,
};

export async function getPublicRequest(db: Database, propertyId: string, reference: string) {
  const ref = normalizeCode(reference);
  if (!isRequestReference(ref)) return null;
  const [row] = await db
    .select({ id: serviceRequests.id, finalAmountMinor: serviceRequests.finalAmountMinor, notes: serviceRequests.notes, ...publicRequestColumns })
    .from(serviceRequests)
    .innerJoin(services, eq(services.id, serviceRequests.serviceId))
    .where(and(eq(serviceRequests.reference, ref), eq(serviceRequests.propertyId, propertyId)))
    .limit(1);
  if (!row) return null;
  const events = await db
    .select({ toStatus: requestStatusEvents.toStatus, createdAt: requestStatusEvents.createdAt })
    .from(requestStatusEvents)
    .where(eq(requestStatusEvents.requestId, row.id))
    .orderBy(asc(requestStatusEvents.createdAt));
  const { id: _id, finalAmountMinor, notes, ...publicFields } = row;
  void _id;
  // The amount the guest actually paid, shown in place of the estimate once the request
  // is completed. Decided here (server side), so it never leaves the server for other statuses.
  const paidAmountMinor = row.status === "completed" ? finalAmountMinor : null;
  // Only "is it an appointment?" leaves the server, never the notes themselves.
  return { ...publicFields, paidAmountMinor, isAppointment: isAppointmentSummary(notes), events };
}

/**
 * "My requests": the public view of several references at once, newest first.
 * Only references that belong to THIS property are returned; malformed ones are ignored.
 */
export async function listPublicRequests(db: Database, propertyId: string, references: readonly string[]) {
  const refs = [...new Set(references.map(normalizeCode).filter(isRequestReference))].slice(0, MY_REQUESTS_MAX);
  if (refs.length === 0) return [];
  return db
    .select(publicRequestColumns)
    .from(serviceRequests)
    .innerJoin(services, eq(services.id, serviceRequests.serviceId))
    .where(and(eq(serviceRequests.propertyId, propertyId), inArray(serviceRequests.reference, refs)))
    .orderBy(desc(serviceRequests.createdAt));
}
export type PublicRequestSummary = Awaited<ReturnType<typeof listPublicRequests>>[number];

export const STATUS_FILTERS = {
  open: ["new", "confirmed"],
  new: ["new"],
  confirmed: ["confirmed"],
  completed: ["completed"],
  closed: ["rejected", "cancelled"],
} as const satisfies Record<string, readonly RequestStatus[]>;
export type StatusFilter = keyof typeof STATUS_FILTERS | "all";

export async function listRequestsForAdmin(db: Database, organizationId: string, filter: StatusFilter = "all", limit = 200) {
  const conditions: SQL[] = [eq(serviceRequests.organizationId, organizationId)];
  if (filter !== "all") conditions.push(inArray(serviceRequests.status, [...STATUS_FILTERS[filter]]));
  return db
    .select({
      id: serviceRequests.id,
      reference: serviceRequests.reference,
      status: serviceRequests.status,
      guestName: serviceRequests.guestName,
      startDate: serviceRequests.startDate,
      endDate: serviceRequests.endDate,
      participants: serviceRequests.participants,
      preferredTime: serviceRequests.preferredTime,
      transferDirection: serviceRequests.transferDirection,
      flightNumber: serviceRequests.flightNumber,
      flightTime: serviceRequests.flightTime,
      estimatedAmountMinor: serviceRequests.estimatedAmountMinor,
      finalAmountMinor: serviceRequests.finalAmountMinor,
      createdAt: serviceRequests.createdAt,
      serviceTitle: services.title,
      serviceCategory: services.category,
      propertyName: properties.name,
    })
    .from(serviceRequests)
    .innerJoin(services, eq(services.id, serviceRequests.serviceId))
    .innerJoin(properties, eq(properties.id, serviceRequests.propertyId))
    .where(and(...conditions))
    .orderBy(desc(serviceRequests.createdAt))
    .limit(limit);
}

export async function countRequestsByStatus(db: Database, organizationId: string): Promise<Record<RequestStatus, number>> {
  const rows = await db
    .select({ status: serviceRequests.status, n: count() })
    .from(serviceRequests)
    .where(eq(serviceRequests.organizationId, organizationId))
    .groupBy(serviceRequests.status);
  const counts: Record<RequestStatus, number> = { new: 0, confirmed: 0, rejected: 0, cancelled: 0, completed: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

/**
 * Creation times (ISO, newest first) of the most recent requests still "new". The live
 * admin banner compares them with what the tab last saw (see src/lib/live-arrivals.ts).
 */
export async function recentNewRequestTimes(db: Database, organizationId: string, limit = 20): Promise<string[]> {
  const rows = await db
    .select({ createdAt: serviceRequests.createdAt })
    .from(serviceRequests)
    .where(and(eq(serviceRequests.organizationId, organizationId), eq(serviceRequests.status, "new")))
    .orderBy(desc(serviceRequests.createdAt))
    .limit(limit);
  return rows.map((r) => r.createdAt.toISOString());
}

/** Gross value of completed requests (sales volume, NOT revenue or profit). */
export async function completedSalesMinor(db: Database, organizationId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${serviceRequests.finalAmountMinor}), 0)::int` })
    .from(serviceRequests)
    .where(and(eq(serviceRequests.organizationId, organizationId), eq(serviceRequests.status, "completed")));
  return row?.total ?? 0;
}

export async function getRequestForAdmin(db: Database, organizationId: string, requestId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return null;
  const [row] = await db
    .select({
      request: serviceRequests,
      serviceTitle: services.title,
      serviceCategory: services.category,
      servicePriceUnit: services.priceUnit,
      servicePriceFromMinor: services.priceFromMinor,
      serviceMarginBps: services.marginBps,
      serviceProvider: services.provider,
      propertyName: properties.name,
      propertySlug: properties.publicSlug,
    })
    .from(serviceRequests)
    .innerJoin(services, eq(services.id, serviceRequests.serviceId))
    .innerJoin(properties, eq(properties.id, serviceRequests.propertyId))
    .where(and(eq(serviceRequests.id, requestId), eq(serviceRequests.organizationId, organizationId)))
    .limit(1);
  if (!row) return null;
  const events = await db
    .select()
    .from(requestStatusEvents)
    .where(eq(requestStatusEvents.requestId, requestId))
    .orderBy(asc(requestStatusEvents.createdAt));
  return { ...row, events };
}

export type TransitionFailure = "not_found" | "invalid_transition" | "conflict" | "amount_required" | "invalid_amount";
export type TransitionResult = { ok: true; status: RequestStatus } | { ok: false; reason: TransitionFailure };

/**
 * Moves a request to a new status on behalf of a staff member of `organizationId`.
 * `finalAmountMinor` is required (and only accepted) when completing.
 */
export async function transitionRequest(
  db: Database,
  scope: { organizationId: string; actorUserId: string },
  requestId: string,
  to: RequestStatus,
  options: { finalAmountMinor?: number; note?: string | null } = {},
): Promise<TransitionResult> {
  if (to === "completed") {
    if (options.finalAmountMinor === undefined) return { ok: false, reason: "amount_required" };
    try {
      assertMinorAmount(options.finalAmountMinor);
    } catch {
      return { ok: false, reason: "invalid_amount" };
    }
  }

  return db.transaction(async (tx: Tx) => {
    const [current] = await tx
      .select({ status: serviceRequests.status })
      .from(serviceRequests)
      .where(and(eq(serviceRequests.id, requestId), eq(serviceRequests.organizationId, scope.organizationId)))
      .limit(1);
    if (!current) return { ok: false as const, reason: "not_found" as const };
    if (!canTransition(current.status, to)) return { ok: false as const, reason: "invalid_transition" as const };

    const dbNow = sql`now()`;
    const timestamps =
      to === "confirmed"
        ? { confirmedAt: dbNow }
        : to === "completed"
          ? {
              completedAt: dbNow,
              finalAmountMinor: options.finalAmountMinor,
              // Snapshot the service's current margin (null if not set yet).
              marginBps: sql<number | null>`(select s.margin_bps from services s where s.id = ${serviceRequests.serviceId})`,
            }
          : { closedAt: dbNow };

    const [updated] = await tx
      .update(serviceRequests)
      .set({ status: to, ...timestamps, updatedAt: dbNow })
      .where(
        and(
          eq(serviceRequests.id, requestId),
          eq(serviceRequests.organizationId, scope.organizationId),
          eq(serviceRequests.status, current.status), // someone else may have changed it meanwhile
        ),
      )
      .returning({ status: serviceRequests.status });
    if (!updated) return { ok: false as const, reason: "conflict" as const };

    await tx.insert(requestStatusEvents).values({
      requestId,
      fromStatus: current.status,
      toStatus: to,
      actorUserId: scope.actorUserId,
      note: options.note?.trim() || null,
    });
    return { ok: true as const, status: updated.status };
  });
}

/**
 * Adds an internal staff note to a request without changing its status
 * (stored as a history event where from = to = the current status).
 */
export async function addRequestNote(
  db: Database,
  scope: { organizationId: string; actorUserId: string },
  requestId: string,
  note: string,
): Promise<{ ok: true } | { ok: false; reason: "not_found" | "empty" }> {
  const text = note.trim();
  if (!text) return { ok: false, reason: "empty" };
  const [current] = await db
    .select({ status: serviceRequests.status })
    .from(serviceRequests)
    .where(and(eq(serviceRequests.id, requestId), eq(serviceRequests.organizationId, scope.organizationId)))
    .limit(1);
  if (!current) return { ok: false, reason: "not_found" };
  await db.insert(requestStatusEvents).values({
    requestId,
    fromStatus: current.status,
    toStatus: current.status,
    actorUserId: scope.actorUserId,
    note: text.slice(0, 500),
  });
  return { ok: true };
}
