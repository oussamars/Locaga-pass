import type { ServiceCategory } from "./categories";

/**
 * Medical consultation requests: the few facts a receptionist needs, chosen from fixed lists.
 * There is deliberately no free text, so guests can't send us health details.
 *
 * The choices are stored as ONE readable line in service_requests.notes (no extra columns):
 *   "Appointment: First consultation · Preferred time: Morning · Language: English"
 * Written in English because only staff read it. isAppointmentSummary() recognises that exact
 * line, so a request stays an appointment even if staff later switch the service's type.
 */
export const APPOINTMENT_TYPES = ["first_consultation", "quote", "treatment", "follow_up"] as const;
/** A general practitioner sees the guest at the practice or at the apartment. */
export const DOCTOR_APPOINTMENT_TYPES = ["practice", "home_visit"] as const;
export type AppointmentType = (typeof APPOINTMENT_TYPES)[number] | (typeof DOCTOR_APPOINTMENT_TYPES)[number];

export const PREFERRED_TIMES = ["morning", "afternoon", "evening"] as const;
export type PreferredTime = (typeof PREFERRED_TIMES)[number];

/** Airport transfers: the guest lands (arrival) or flies home (departure). */
export const TRANSFER_DIRECTIONS = ["arrival", "departure"] as const;
export type TransferDirection = (typeof TRANSFER_DIRECTIONS)[number];

export const SPOKEN_LANGUAGES = ["fr", "en", "ar", "es", "de", "other"] as const;
export type SpokenLanguage = (typeof SPOKEN_LANGUAGES)[number];

export type Appointment = { appointmentType: AppointmentType; preferredTime: PreferredTime; language: SpokenLanguage };

export function appointmentTypesFor(category: ServiceCategory): readonly AppointmentType[] {
  return category === "health" ? DOCTOR_APPOINTMENT_TYPES : APPOINTMENT_TYPES;
}

const TYPE_LABEL: Record<AppointmentType, string> = {
  first_consultation: "First consultation",
  quote: "Quote / estimate",
  treatment: "Treatment appointment",
  follow_up: "Follow-up",
  practice: "Consultation at the practice",
  home_visit: "Home visit",
};
const TIME_LABEL: Record<PreferredTime, string> = { morning: "Morning", afternoon: "Afternoon", evening: "Evening" };
const LANGUAGE_LABEL: Record<SpokenLanguage, string> = { fr: "French", en: "English", ar: "Arabic", es: "Spanish", de: "German", other: "Other" };

const DIRECTION_LABEL: Record<TransferDirection, string> = { arrival: "Arrival", departure: "Departure" };

/** The stored columns are plain text (with CHECK constraints), hence the string types. */
type RequestTime = { preferredTime: string | null; transferDirection: string | null; flightNumber: string | null; flightTime: string | null };

/** English labels for staff; an unknown value is shown as it is. */
export const preferredTimeLabel = (v: string): string => TIME_LABEL[v as PreferredTime] ?? v;
export const transferDirectionLabel = (v: string): string => DIRECTION_LABEL[v as TransferDirection] ?? v;

/** One short line for the staff's requests table: "Morning", "Arrival 14:30 · AT430", or null. */
export function requestTimeLabel(r: RequestTime): string | null {
  const flight = [r.transferDirection && transferDirectionLabel(r.transferDirection), r.flightTime].filter(Boolean).join(" ");
  return [r.preferredTime && preferredTimeLabel(r.preferredTime), flight, r.flightNumber].filter(Boolean).join(" · ") || null;
}

export function appointmentSummary(a: Appointment): string {
  return `Appointment: ${TYPE_LABEL[a.appointmentType]} · Preferred time: ${TIME_LABEL[a.preferredTime]} · Language: ${LANGUAGE_LABEL[a.language]}`;
}

const oneOf = (labels: Record<string, string>) => `(?:${Object.values(labels).join("|")})`;
const SUMMARY = new RegExp(`^Appointment: ${oneOf(TYPE_LABEL)} · Preferred time: ${oneOf(TIME_LABEL)} · Language: ${oneOf(LANGUAGE_LABEL)}$`);

export function isAppointmentSummary(notes: string | null): boolean {
  return notes !== null && SUMMARY.test(notes);
}
