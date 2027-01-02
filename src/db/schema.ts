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
  uuid,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";
// Relative path: drizzle-kit and the seed scripts load this file outside Next.js.
import { SERVICE_CATEGORIES } from "../lib/categories";
import { LOCAL_PLACE_CATEGORIES } from "../lib/local-places";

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
// Single role for the MVP; a "staff" role can be added later without data migration.
export const userRole = pgEnum("user_role", ["admin"]);
export const propertyStatus = pgEnum("property_status", ["draft", "published", "archived"]);
// New categories are APPENDED (ALTER TYPE … ADD VALUE): never reorder or remove a value.
export const serviceCategory = pgEnum("service_category", SERVICE_CATEGORIES);
export const priceUnit = pgEnum("price_unit", ["per_day", "per_person", "per_trip", "flat", "on_request"]);
export const localPlaceCategory = pgEnum("local_place_category", LOCAL_PLACE_CATEGORIES);
export const publishStatus = pgEnum("publish_status", ["draft", "published"]);
export const requestStatus = pgEnum("request_status", ["new", "confirmed", "rejected", "cancelled", "completed"]);
export const analyticsEventType = pgEnum("analytics_event_type", [
  "page_view",
  "service_view",
  "request_submitted",
]);

// ─── Tenancy & users ──────────────────────────────────────────────────────
export const organizations = pgTable("organizations", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: createdAt(),
}).enableRLS();

/** App-level profile for a Supabase Auth user: which organization and which role. */
export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  organizationId: orgId(),
  role: userRole("role").notNull(),
  displayName: text("display_name").notNull(),
  createdAt: createdAt(),
}).enableRLS();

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
    /** LOCAGA discount shown to guests, in basis points (1_000 = 10 %). 0 = none. */
    discountBps: integer("discount_bps").notNull().default(0),
    /**
     * LOCAGA's margin: the share of the amount the guest pays that LOCAGA keeps, in basis
     * points (2_000 = 20 %). null = not set yet (earnings unknown, never guessed).
     */
    marginBps: integer("margin_bps"),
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
    check("services_discount_range", sql`${t.discountBps} BETWEEN 0 AND 5000`),
    check("services_margin_range", sql`${t.marginBps} IS NULL OR ${t.marginBps} BETWEEN 0 AND 10000`),
  ],
).enableRLS();

// ─── Local guide ──────────────────────────────────────────────────────────
/** LOCAGA's recommended places around Agadir, shared by all its apartments. */
export const localPlaces = pgTable(
  "local_places",
  {
    id: id(),
    organizationId: orgId(),
    category: localPlaceCategory("category").notNull(),
    name: text("name").notNull(),
    description: jsonb("description").$type<I18nText>().notNull(),
    area: text("area"),
    /** https link to the place on a map (validated against an allow-list of map hosts). */
    mapUrl: text("map_url").notNull(),
    image: text("image"),
    status: publishStatus("status").notNull().default("draft"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("local_places_org_status_idx").on(t.organizationId, t.status, t.category)],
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
    /** Part of the day the guest prefers: "morning" | "afternoon" | "evening" (activities). */
    preferredTime: text("preferred_time"),
    /** Airport transfers only: direction ("arrival" | "departure"), flight number and local flight time (HH:MM). */
    transferDirection: text("transfer_direction"),
    flightNumber: text("flight_number"),
    flightTime: text("flight_time"),
    /** Indicative estimate computed by the SERVER from the catalogue at submission time. */
    estimatedAmountMinor: integer("estimated_amount_minor"),
    /** LOCAGA discount at submission time (snapshot: later catalogue changes don't alter it). */
    discountBps: integer("discount_bps").notNull().default(0),
    /** Estimate BEFORE the discount (the struck-through price); null when there was no discount. */
    estimatedListAmountMinor: integer("estimated_list_amount_minor"),
    /** Final sale amount entered by staff when completing the request. */
    finalAmountMinor: integer("final_amount_minor"),
    /** Service margin copied when the request is COMPLETED, so later catalogue edits don't rewrite past earnings. */
    marginBps: integer("margin_bps"),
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
    check("service_requests_preferred_time", sql`${t.preferredTime} IS NULL OR ${t.preferredTime} IN ('morning', 'afternoon', 'evening')`),
    check("service_requests_transfer_direction", sql`${t.transferDirection} IS NULL OR ${t.transferDirection} IN ('arrival', 'departure')`),
    check("service_requests_flight_time", sql`${t.flightTime} IS NULL OR ${t.flightTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`),
    check("service_requests_participants", sql`${t.participants} IS NULL OR ${t.participants} BETWEEN 1 AND 50`),
    check("service_requests_amounts_nonneg", sql`(${t.estimatedAmountMinor} IS NULL OR ${t.estimatedAmountMinor} >= 0) AND (${t.finalAmountMinor} IS NULL OR ${t.finalAmountMinor} >= 0)`),
    check("service_requests_discount_range", sql`${t.discountBps} BETWEEN 0 AND 5000`),
    check("service_requests_margin_range", sql`${t.marginBps} IS NULL OR ${t.marginBps} BETWEEN 0 AND 10000`),
    check("service_requests_list_amount_nonneg", sql`${t.estimatedListAmountMinor} IS NULL OR ${t.estimatedListAmountMinor} >= 0`),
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
