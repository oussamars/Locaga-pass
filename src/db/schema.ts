/**
 * LOCAGA Pass database schema (Drizzle ORM → PostgreSQL on Supabase).
 *
 * Conventions
 * - Every tenant table has `organization_id` (future SaaS: one org per conciergerie).
 *   Deleting an organization cascades to all its data.
 * - Money: integer minor units (`*_minor`, MAD centimes). Rates: basis points (`*_bps`).
 * - Translatable text: JSONB `{ fr, en }`.
 * - Row Level Security is ENABLED with NO policies on every table: Supabase's
 *   auto-generated REST API therefore returns nothing to browser keys. The app reads
 *   and writes only from the server, via a direct Postgres connection (ADR-002).
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

export type I18nText = { fr: string; en: string };
export type I18nList = { fr: string[]; en: string[] };
export type PropertyGuide = {
  houseRules: I18nList;
  checkoutSteps: I18nList;
  parking: I18nText;
  appliances: I18nList;
  contacts: Array<{ label: I18nText; phone: string }>;
};

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const orgId = () =>
  uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" });

// ─── Enums ────────────────────────────────────────────────────────────────
export const userRole = pgEnum("user_role", ["admin", "partner"]);
export const propertyStatus = pgEnum("property_status", ["draft", "published", "archived"]);
export const serviceCategory = pgEnum("service_category", ["car_rental", "activity", "transfer", "home_service"]);
export const priceUnit = pgEnum("price_unit", ["per_day", "per_person", "per_trip", "flat", "on_request"]);
export const publishStatus = pgEnum("publish_status", ["draft", "published"]);
export const requestStatus = pgEnum("request_status", ["new", "confirmed", "rejected", "cancelled", "completed"]);
export const analyticsEventType = pgEnum("analytics_event_type", [
  "page_view",
  "service_view",
  "request_submitted",
  "offer_view",
  "coupon_issued",
]);
export const activeStatus = pgEnum("active_status", ["active", "inactive"]);
export const commissionType = pgEnum("commission_type", ["percent", "fixed"]);
export const stayStatus = pgEnum("stay_status", ["active", "cancelled"]);
export const couponStatus = pgEnum("coupon_status", ["issued", "redeemed", "void"]);
export const commissionStatus = pgEnum("commission_status", ["receivable", "collected"]);

// ─── Tenancy & users ──────────────────────────────────────────────────────
export const organizations = pgTable("organizations", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: createdAt(),
}).enableRLS();

/** App-level profile for a Supabase Auth user: which org, which role, which partner. */
export const profiles = pgTable(
  "profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    organizationId: orgId(),
    role: userRole("role").notNull(),
    partnerId: uuid("partner_id").references((): AnyPgColumn => partners.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    // A partner user must be linked to exactly one partner; an admin to none.
    check("profiles_partner_link", sql`(${t.role} = 'partner') = (${t.partnerId} IS NOT NULL)`),
  ],
).enableRLS();

// ─── Properties & catalogue ───────────────────────────────────────────────
export const properties = pgTable(
  "properties",
  {
    id: id(),
    organizationId: orgId(),
    /** Random, unguessable slug used in the QR URL /p/{publicSlug}. */
    publicSlug: text("public_slug").notNull().unique(),
    name: text("name").notNull(),
    neighborhood: text("neighborhood").notNull(),
    status: propertyStatus("status").notNull().default("draft"),
    coverImage: text("cover_image"),
    gallery: jsonb("gallery").$type<string[]>().notNull().default([]),
    welcome: jsonb("welcome").$type<I18nText>().notNull(),
    wifiSsid: text("wifi_ssid"),
    wifiPassword: text("wifi_password"),
    checkinTime: text("checkin_time").notNull().default("15:00"),
    checkoutTime: text("checkout_time").notNull().default("11:00"),
    bedrooms: integer("bedrooms"),
    maxGuests: integer("max_guests"),
    guide: jsonb("guide").$type<PropertyGuide>().notNull(),
    supportWhatsapp: text("support_whatsapp").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("properties_org_status_idx").on(t.organizationId, t.status),
    check("properties_times_format", sql`${t.checkinTime} ~ '^[0-2][0-9]:[0-5][0-9]$' AND ${t.checkoutTime} ~ '^[0-2][0-9]:[0-5][0-9]$'`),
  ],
).enableRLS();

export const services = pgTable(
  "services",
  {
    id: id(),
    organizationId: orgId(),
    category: serviceCategory("category").notNull(),
    title: jsonb("title").$type<I18nText>().notNull(),
    summary: jsonb("summary").$type<I18nText>().notNull(),
    description: jsonb("description").$type<I18nText>().notNull(),
    inclusions: jsonb("inclusions").$type<I18nList>().notNull().default({ fr: [], en: [] }),
    image: text("image"),
    priceFromMinor: integer("price_from_minor"),
    priceUnit: priceUnit("price_unit").notNull(),
    currency: text("currency").notNull().default("MAD"),
    /** Category-specific facts shown as chips, e.g. { seats: 5, gearbox: "manual" }. */
    attributes: jsonb("attributes").$type<Record<string, string | number | boolean>>().notNull().default({}),
    provider: text("provider"), // e.g. "LOCAGA Cars", "AgadirVisit"
    status: publishStatus("status").notNull().default("draft"),
    featured: boolean("featured").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("services_org_status_category_idx").on(t.organizationId, t.status, t.category),
    check("services_price_nonneg", sql`${t.priceFromMinor} IS NULL OR ${t.priceFromMinor} >= 0`),
    check("services_price_required", sql`${t.priceUnit} = 'on_request' OR ${t.priceFromMinor} IS NOT NULL`),
  ],
).enableRLS();

// ─── Service requests ─────────────────────────────────────────────────────
export const serviceRequests = pgTable(
  "service_requests",
  {
    id: id(),
    /** Human-friendly reference shown to the guest and staff, e.g. REQ-7K2P9X. */
    reference: text("reference").notNull().unique(),
    organizationId: orgId(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    status: requestStatus("status").notNull().default("new"),
    guestName: text("guest_name").notNull(),
    guestPhone: text("guest_phone").notNull(),
    guestEmail: text("guest_email"),
    locale: text("locale").notNull().default("fr"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    participants: integer("participants"),
    notes: text("notes"),
    /** Indicative estimate computed by the SERVER from the catalogue at submission time. */
    estimatedAmountMinor: integer("estimated_amount_minor"),
    /** Final sale amount entered by staff when completing the request. */
    finalAmountMinor: integer("final_amount_minor"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }), // rejected or cancelled
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("service_requests_org_status_created_idx").on(t.organizationId, t.status, t.createdAt),
    index("service_requests_property_idx").on(t.propertyId),
    check("service_requests_dates", sql`${t.endDate} IS NULL OR ${t.endDate} >= ${t.startDate}`),
    check("service_requests_participants", sql`${t.participants} IS NULL OR ${t.participants} BETWEEN 1 AND 50`),
    check("service_requests_amounts_nonneg", sql`(${t.estimatedAmountMinor} IS NULL OR ${t.estimatedAmountMinor} >= 0) AND (${t.finalAmountMinor} IS NULL OR ${t.finalAmountMinor} >= 0)`),
    check("service_requests_completed_amount", sql`${t.status} <> 'completed' OR (${t.finalAmountMinor} IS NOT NULL AND ${t.finalAmountMinor} > 0)`),
  ],
).enableRLS();

export const requestStatusEvents = pgTable(
  "request_status_events",
  {
    id: id(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => serviceRequests.id, { onDelete: "cascade" }),
    fromStatus: requestStatus("from_status"),
    toStatus: requestStatus("to_status").notNull(),
    actorUserId: uuid("actor_user_id"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("request_status_events_request_idx").on(t.requestId, t.createdAt)],
).enableRLS();

// ─── Analytics & rate limiting ────────────────────────────────────────────
export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    organizationId: orgId(),
    propertyId: uuid("property_id").references(() => properties.id, { onDelete: "cascade" }),
    type: analyticsEventType("type").notNull(),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    offerId: uuid("offer_id").references((): AnyPgColumn => partnerOffers.id, { onDelete: "set null" }),
    /** Random per-browser id (cookie) to count unique visitors. No personal data. */
    anonSessionId: text("anon_session_id"),
    createdAt: createdAt(),
  },
  (t) => [index("analytics_events_org_type_created_idx").on(t.organizationId, t.type, t.createdAt)],
).enableRLS();

export const rateLimits = pgTable(
  "rate_limits",
  {
    /** e.g. "request:<sha256(ip+salt)>" */
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
).enableRLS();

// ─── Partners, offers, stays, coupons, redemptions (P1) ───────────────────
export const partners = pgTable(
  "partners",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    category: text("category").notNull(), // restaurant, spa, shop…
    description: jsonb("description").$type<I18nText>().notNull(),
    address: text("address"),
    phone: text("phone"),
    image: text("image"),
    status: activeStatus("status").notNull().default("active"),
    createdAt: createdAt(),
  },
  (t) => [index("partners_org_idx").on(t.organizationId)],
).enableRLS();

export const partnerOffers = pgTable(
  "partner_offers",
  {
    id: id(),
    organizationId: orgId(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    title: jsonb("title").$type<I18nText>().notNull(),
    description: jsonb("description").$type<I18nText>().notNull(),
    image: text("image"),
    discountBps: integer("discount_bps").notNull(),
    commissionType: commissionType("commission_type").notNull(),
    commissionBps: integer("commission_bps"),
    commissionFixedMinor: integer("commission_fixed_minor"),
    couponTtlHours: integer("coupon_ttl_hours").notNull().default(48),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    status: activeStatus("status").notNull().default("active"),
    createdAt: createdAt(),
  },
  (t) => [
    index("partner_offers_org_status_idx").on(t.organizationId, t.status),
    check("partner_offers_discount_range", sql`${t.discountBps} BETWEEN 0 AND 10000`),
    check("partner_offers_ttl", sql`${t.couponTtlHours} BETWEEN 1 AND 720`),
    check(
      "partner_offers_commission_rule",
      sql`(${t.commissionType} = 'percent' AND ${t.commissionBps} BETWEEN 0 AND 10000 AND ${t.commissionFixedMinor} IS NULL)
       OR (${t.commissionType} = 'fixed' AND ${t.commissionFixedMinor} >= 0 AND ${t.commissionBps} IS NULL)`,
    ),
  ],
).enableRLS();

/** A guest stay. The guest proves eligibility with a stay code (stored hashed only). */
export const stays = pgTable(
  "stays",
  {
    id: id(),
    organizationId: orgId(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    label: text("label").notNull(), // e.g. "Demo stay — Océan, 12–16 Dec" (no guest PII)
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: stayStatus("status").notNull().default("active"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("stays_code_hash_unique").on(t.codeHash),
    index("stays_property_idx").on(t.propertyId),
    check("stays_dates", sql`${t.endsAt} > ${t.startsAt}`),
  ],
).enableRLS();

export const coupons = pgTable(
  "coupons",
  {
    id: id(),
    organizationId: orgId(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => partnerOffers.id, { onDelete: "cascade" }),
    /** Denormalised from the offer so merchant authorization is a single equality check. */
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    stayId: uuid("stay_id")
      .notNull()
      .references(() => stays.id, { onDelete: "cascade" }),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    status: couponStatus("status").notNull().default("issued"),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
  },
  (t) => [
    unique("coupons_one_per_stay_offer").on(t.stayId, t.offerId),
    index("coupons_partner_status_idx").on(t.partnerId, t.status),
    check("coupons_redeemed_consistency", sql`(${t.status} = 'redeemed') = (${t.redeemedAt} IS NOT NULL)`),
  ],
).enableRLS();

export const redemptions = pgTable(
  "redemptions",
  {
    id: id(),
    organizationId: orgId(),
    /** UNIQUE: second line of defence against double redemption. */
    couponId: uuid("coupon_id")
      .notNull()
      .unique()
      .references(() => coupons.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    redeemedBy: uuid("redeemed_by").notNull(),
    originalMinor: integer("original_minor").notNull(),
    discountMinor: integer("discount_minor").notNull(),
    customerPaysMinor: integer("customer_pays_minor").notNull(),
    commissionMinor: integer("commission_minor").notNull(),
    /** Snapshot of the offer terms used for the calculation (audit trail). */
    terms: jsonb("terms")
      .$type<{ discountBps: number; commissionType: "percent" | "fixed"; commissionBps: number | null; commissionFixedMinor: number | null }>()
      .notNull(),
    commissionStatus: commissionStatus("commission_status").notNull().default("receivable"),
    collectedAt: timestamp("collected_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("redemptions_org_commission_idx").on(t.organizationId, t.commissionStatus),
    index("redemptions_partner_created_idx").on(t.partnerId, t.createdAt),
    check("redemptions_amounts", sql`${t.originalMinor} > 0 AND ${t.discountMinor} >= 0 AND ${t.commissionMinor} >= 0
      AND ${t.customerPaysMinor} = ${t.originalMinor} - ${t.discountMinor}
      AND ${t.commissionMinor} <= ${t.customerPaysMinor}`),
    check("redemptions_collected_consistency", sql`(${t.commissionStatus} = 'collected') = (${t.collectedAt} IS NOT NULL)`),
  ],
).enableRLS();
