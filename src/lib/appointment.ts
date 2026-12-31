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

export function appointmentSummary(a: Appointment): string {
  return `Appointment: ${TYPE_LABEL[a.appointmentType]} · Preferred time: ${TIME_LABEL[a.preferredTime]} · Language: ${LANGUAGE_LABEL[a.language]}`;
}

const oneOf = (labels: Record<string, string>) => `(?:${Object.values(labels).join("|")})`;
const SUMMARY = new RegExp(`^Appointment: ${oneOf(TYPE_LABEL)} · Preferred time: ${oneOf(TIME_LABEL)} · Language: ${oneOf(LANGUAGE_LABEL)}$`);

export function isAppointmentSummary(notes: string | null): boolean {
  return notes !== null && SUMMARY.test(notes);
}
