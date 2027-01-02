import { describe, expect, it } from "vitest";
import { APPOINTMENT_TYPES, DOCTOR_APPOINTMENT_TYPES, PREFERRED_TIMES, SPOKEN_LANGUAGES, appointmentSummary, appointmentTypesFor, isAppointmentSummary, requestTimeLabel } from "@/lib/appointment";
import { validateRequestInput } from "@/lib/request-input";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const TODAY = "2026-12-07";
const base = { guestName: "Sara Martin", guestPhone: "+33 6 12 34 56 78", startDate: "2026-12-10" };
const choices = { appointmentType: "first_consultation", preferredTime: "morning", language: "en" };

describe("appointment summary", () => {
  it("writes one line for the receptionist and recognises every line it can write", () => {
    expect(appointmentSummary({ appointmentType: "first_consultation", preferredTime: "morning", language: "en" })).toBe("Appointment: First consultation · Preferred time: Morning · Language: English");
    for (const appointmentType of [...APPOINTMENT_TYPES, ...DOCTOR_APPOINTMENT_TYPES])
      for (const preferredTime of PREFERRED_TIMES) for (const language of SPOKEN_LANGUAGES) expect(isAppointmentSummary(appointmentSummary({ appointmentType, preferredTime, language }))).toBe(true);
  });

  it("doesn't mistake an ordinary message for an appointment", () => {
    const line = appointmentSummary({ appointmentType: "quote", preferredTime: "evening", language: "fr" });
    for (const notes of [null, "", "Appointment: tomorrow please", `${line} and my allergies`, `Hi\n${line}`]) expect(isAppointmentSummary(notes)).toBe(false);
  });

  it("every choice is translated for guests", () => {
    const keys = [...[...APPOINTMENT_TYPES, ...DOCTOR_APPOINTMENT_TYPES].map((v) => `type_${v}`), ...PREFERRED_TIMES.map((v) => `time_${v}`), ...SPOKEN_LANGUAGES.map((v) => `language_${v}`)];
    for (const k of keys) {
      expect((fr.request as Record<string, unknown>)[k], k).toBeTruthy();
      expect((en.request as Record<string, unknown>)[k], k).toBeTruthy();
    }
  });
});

describe("requestTimeLabel (staff)", () => {
  const none = { preferredTime: null, transferDirection: null, flightNumber: null, flightTime: null };
  it("is short, in English, and null when there is no time", () => {
    expect(requestTimeLabel({ ...none, preferredTime: "morning" })).toBe("Morning");
    expect(requestTimeLabel({ ...none, transferDirection: "arrival", flightTime: "14:30", flightNumber: "AT430" })).toBe("Arrival 14:30 · AT430");
    expect(requestTimeLabel({ ...none, transferDirection: "departure", flightTime: "06:05" })).toBe("Departure 06:05");
    expect(requestTimeLabel(none)).toBeNull();
  });
});

describe("validateRequestInput for a medical consultation", () => {
  it("builds the notes from the choices and never keeps a free-text message", () => {
    const r = validateRequestInput({ ...base, ...choices, notes: "I have diabetes" }, "dental", TODAY, true);
    expect(r).toMatchObject({ ok: true, data: { notes: "Appointment: First consultation · Preferred time: Morning · Language: English", participants: null, preferredTime: null } });
    expect(JSON.stringify(r)).not.toContain("diabetes");
  });

  it("requires the three choices", () => {
    expect(validateRequestInput(base, "dental", TODAY, true)).toEqual({ ok: false, errors: { appointmentType: "required", preferredTime: "required", language: "required" } });
  });

  it("refuses values outside the lists (no text can be smuggled in)", () => {
    for (const field of ["appointmentType", "preferredTime", "language"]) {
      expect(validateRequestInput({ ...base, ...choices, [field]: "my back hurts" }, "dental", TODAY, true)).toEqual({ ok: false, errors: { [field]: "required" } });
    }
  });

  it("a doctor offers the practice or a home visit; the others don't", () => {
    expect(appointmentTypesFor("health")).toEqual(["practice", "home_visit"]);
    expect(validateRequestInput({ ...base, ...choices, appointmentType: "home_visit" }, "health", TODAY, true).ok).toBe(true);
    expect(validateRequestInput({ ...base, ...choices, appointmentType: "home_visit" }, "dental", TODAY, true).ok).toBe(false);
    expect(validateRequestInput({ ...base, ...choices }, "health", TODAY, true).ok).toBe(false);
  });

  it("an ordinary beauty booking keeps its message and ignores the medical choices", () => {
    const r = validateRequestInput({ ...base, ...choices, participants: "2", notes: " For a wedding " }, "beauty", TODAY);
    expect(r).toMatchObject({ ok: true, data: { participants: 2, notes: "For a wedding" } });
  });
});
