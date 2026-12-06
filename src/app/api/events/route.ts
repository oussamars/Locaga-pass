import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { getDb } from "@/db/client";
import { analyticsEvents } from "@/db/schema";
import { serverEnv } from "@/lib/env";
import { getPublishedPropertyBySlug, getPublishedService } from "@/server/guest";
import { clientIp, consumeRateLimit, hashClientKey } from "@/server/rate-limit";

/**
 * Public analytics beacon for the guest portal (page_view, service_view).
 * - Validates input and that the property/service is published (no event spam for
 *   arbitrary ids), rate-limited per hashed IP.
 * - Identifies browsers with a random first-party cookie only: no personal data.
 */
const eventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("page_view"), slug: z.string().max(64) }),
  z.object({ type: z.literal("service_view"), slug: z.string().max(64), serviceId: z.uuid() }),
]);

const SESSION_COOKIE = "lp_sid";
const RATE_LIMIT = { limit: 120, windowSeconds: 600 }; // 120 events / 10 min / IP

export async function POST(request: Request) {
  const parsed = eventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });

  const db = getDb();
  const headerStore = await headers();
  const rate = await consumeRateLimit(db, {
    key: `events:${hashClientKey(clientIp(headerStore), serverEnv().RATE_LIMIT_SALT)}`,
    ...RATE_LIMIT,
  });
  if (!rate.allowed) return new Response(null, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });

  const property = await getPublishedPropertyBySlug(db, parsed.data.slug);
  if (!property) return new Response(null, { status: 404 });

  let serviceId: string | null = null;
  if (parsed.data.type === "service_view") {
    const service = await getPublishedService(db, property.organizationId, parsed.data.serviceId);
    if (!service) return new Response(null, { status: 404 });
    serviceId = service.id;
  }

  const cookieStore = await cookies();
  let sessionId = cookieStore.get(SESSION_COOKIE)?.value;
  if (!sessionId || !z.uuid().safeParse(sessionId).success) {
    sessionId = randomUUID();
    cookieStore.set(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      // Secure whenever served over HTTPS (always on Vercel). Based on the request, not NODE_ENV,
      // so Safari keeps the cookie on http://localhost during local testing.
      secure: new URL(request.url).protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  await db.insert(analyticsEvents).values({
    organizationId: property.organizationId,
    propertyId: property.id,
    type: parsed.data.type,
    serviceId,
    anonSessionId: sessionId,
  });

  return new Response(null, { status: 204 });
}
