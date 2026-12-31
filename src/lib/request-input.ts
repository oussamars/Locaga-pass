import { z } from "zod";
import { applyDiscount } from "./money";

/**
 * Guest request input rules (pure: shared by the form for hints and by the server
 * for enforcement; the server is the authority).
 *
 * The client never sends a price or a status. The service category comes from the
 * DATABASE, not from the form, and decides which fields are required.
 */
import { PREFERRED_TIMES, SPOKEN_LANGUAGES, appointmentSummary, appointmentTypesFor } from "./appointment";
import type { ServiceCategory } from "./categories";

export type { ServiceCategory };
export type PriceUnit = "per_day" | "per_person" | "per_trip" | "flat" | "on_request";

export const REQUEST_FIELDS: Record<ServiceCategory, { endDate: boolean; participants: boolean; maxParticipants: number }> = {
  activity: { endDate: false, participants: true, maxParticipants: 20 },
  car_rental: { endDate: true, participants: false, maxParticipants: 0 },
  transfer: { endDate: false, participants: true, maxParticipants: 8 },
  home_service: { endDate: false, participants: false, maxParticipants: 0 },
  // Medical requests are for one patient (the guest); beauty can be booked for a small group.
  health: { endDate: false, participants: false, maxParticipants: 0 },
  dental: { endDate: false, participants: false, maxParticipants: 0 },
  medical_aesthetics: { endDate: false, participants: false, maxParticipants: 0 },
  beauty: { endDate: false, participants: true, maxParticipants: 6 },
};

export const MAX_DAYS_AHEAD = 365;
export const MAX_RENTAL_DAYS = 60;

/** Machine-readable error codes; the UI translates them. */
export type RequestFieldError =
  | "required"
  | "nameInvalid"
  | "phoneInvalid"
  | "emailInvalid"
  | "dateInvalid"
  | "dateInPast"
  | "dateTooFar"
  | "endBeforeStart"
  | "rentalTooLong"
  | "participantsInvalid"
  | "notesTooLong";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Whole days between two ISO dates (UTC, no DST issues). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Today's date (YYYY-MM-DD) in a time zone — Agadir by default. */
export function todayIn(timeZone = "Africa/Casablanca", now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Keeps "+" and digits: "+33 6 12-34" → "+33612 34" → "+336 1234". */
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  return (trimmed.startsWith("+") ? "+" : "") + trimmed.replace(/\D/g, "");
}

export type RequestInput = {
  guestName: string;
  guestPhone: string;
  guestEmail: string | null;
  startDate: string;
  endDate: string | null;
  participants: number | null;
  notes: string | null;
};

/** Form fields that can carry an error (the last three exist on medical consultations only). */
export type RequestField = keyof RequestInput | "appointmentType" | "preferredTime" | "language";
export type RequestErrors = Partial<Record<RequestField, RequestFieldError>>;

export type ValidationResult = { ok: true; data: RequestInput } | { ok: false; errors: RequestErrors };

const raw = z.object({
  guestName: z.string().default(""),
  guestPhone: z.string().default(""),
  guestEmail: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  participants: z.string().default(""),
  notes: z.string().default(""),
  appointmentType: z.string().default(""),
  preferredTime: z.string().default(""),
  language: z.string().default(""),
});

/**
 * Validates raw form values (strings) for a service category.
 * `consultation` comes from the DATABASE (the service), never from the form: any free-text
 * message is then dropped, and the notes are built from the validated choices only.
 */
export function validateRequestInput(values: Record<string, unknown>, category: ServiceCategory, today: string, consultation = false): ValidationResult {
  const v = raw.parse(Object.fromEntries(Object.entries(values).map(([k, x]) => [k, typeof x === "string" ? x : undefined])));
  const rules = REQUEST_FIELDS[category];
  const errors: RequestErrors = {};

  const guestName = v.guestName.trim().replace(/\s+/g, " ");
  if (!guestName) errors.guestName = "required";
  else if (guestName.length < 2 || guestName.length > 80) errors.guestName = "nameInvalid";

  const guestPhone = normalizePhone(v.guestPhone);
  if (!v.guestPhone.trim()) errors.guestPhone = "required";
  else if (!/^\+?\d{8,15}$/.test(guestPhone)) errors.guestPhone = "phoneInvalid";

  const emailRaw = v.guestEmail.trim();
  const guestEmail = emailRaw ? emailRaw.toLowerCase() : null;
  if (guestEmail && (!z.email().safeParse(guestEmail).success || guestEmail.length > 254)) errors.guestEmail = "emailInvalid";

  const startDate = v.startDate.trim();
  if (!startDate) errors.startDate = "required";
  else if (!isIsoDate(startDate)) errors.startDate = "dateInvalid";
  else if (startDate < today) errors.startDate = "dateInPast";
  else if (daysBetween(today, startDate) > MAX_DAYS_AHEAD) errors.startDate = "dateTooFar";

  let endDate: string | null = null;
  if (rules.endDate) {
    endDate = v.endDate.trim();
    if (!endDate) errors.endDate = "required";
    else if (!isIsoDate(endDate)) errors.endDate = "dateInvalid";
    else if (!errors.startDate && endDate < startDate) errors.endDate = "endBeforeStart";
    else if (!errors.startDate && daysBetween(startDate, endDate) > MAX_RENTAL_DAYS) errors.endDate = "rentalTooLong";
  }

  let participants: number | null = null;
  if (rules.participants) {
    const n = Number(v.participants);
    if (!v.participants.trim()) errors.participants = "required";
    else if (!Number.isInteger(n) || n < 1 || n > rules.maxParticipants) errors.participants = "participantsInvalid";
    else participants = n;
  }

  let notes: string | null = null;
  if (consultation) {
    const appointmentType = appointmentTypesFor(category).find((x) => x === v.appointmentType);
    const preferredTime = PREFERRED_TIMES.find((x) => x === v.preferredTime);
    const language = SPOKEN_LANGUAGES.find((x) => x === v.language);
    if (!appointmentType) errors.appointmentType = "required";
    if (!preferredTime) errors.preferredTime = "required";
    if (!language) errors.language = "required";
    if (appointmentType && preferredTime && language) notes = appointmentSummary({ appointmentType, preferredTime, language });
  } else {
    notes = v.notes.trim() || null;
    if (notes && notes.length > 500) errors.notes = "notesTooLong";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { guestName, guestPhone, guestEmail, startDate, endDate, participants, notes } };
}

type PricedService = { priceFromMinor: number | null; priceUnit: PriceUnit; discountBps?: number };
type EstimateInput = { startDate: string; endDate: string | null; participants: number | null };

/** How many units the catalogue price is multiplied by (days, people, or 1). */
function quantity(priceUnit: PriceUnit, input: EstimateInput): number {
  if (priceUnit === "per_day") return Math.max(1, input.endDate ? daysBetween(input.startDate, input.endDate) : 1);
  if (priceUnit === "per_person") return Math.max(1, input.participants ?? 1);
  return 1;
}

/**
 * Indicative estimate in minor units, computed from the CATALOGUE price.
 * per_day: rental days (return − pick-up, minimum 1); per_person: × participants;
 * per_trip / flat: unit price; on_request: no estimate.
 *
 * With a LOCAGA discount, the UNIT price is discounted first and then multiplied, so the
 * guest sees consistent figures ("342 MAD / pers." × 2 = 684 MAD).
 * `list` is the same estimate without the discount (the struck-through price).
 */
export function estimateBreakdown(service: PricedService, input: EstimateInput): { list: number; final: number; discountBps: number } | null {
  const unit = service.priceFromMinor;
  if (unit === null || service.priceUnit === "on_request") return null;
  const discountBps = service.discountBps ?? 0;
  const n = quantity(service.priceUnit, input);
  return { list: unit * n, final: applyDiscount(unit, discountBps) * n, discountBps };
}

/** The estimate the guest pays (after any discount). */
export function estimateMinor(service: PricedService, input: EstimateInput): number | null {
  return estimateBreakdown(service, input)?.final ?? null;
}
