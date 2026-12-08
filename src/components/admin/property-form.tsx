"use client";

import { BookOpen, Building2, CheckCircle2, Images, Loader2, Save, Wifi } from "lucide-react";
import { startTransition, useActionState } from "react";
import { saveProperty, type SaveState } from "@/app/admin/properties/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { a11y, Field, FormSection, SaveBar, SelectField } from "./form-field";
import { ImageUpload } from "./image-upload";

/** Flat string values for the form (see toPropertyFormInitial in the page). */
export type PropertyFormInitial = Record<
  | "name" | "neighborhood" | "status" | "welcomeFr" | "welcomeEn" | "wifiSsid" | "wifiPassword" | "checkinTime" | "checkoutTime"
  | "bedrooms" | "maxGuests" | "supportWhatsapp" | "houseRulesFr" | "houseRulesEn" | "checkoutStepsFr" | "checkoutStepsEn"
  | "appliancesFr" | "appliancesEn" | "parkingFr" | "parkingEn" | "contacts",
  string
> & { coverImage: string[]; gallery: string[] };

const initialState: SaveState = { status: "idle", errors: {}, message: null };

export function PropertyForm({ propertyId, initial }: { propertyId: string | null; initial: PropertyFormInitial }) {
  const [state, formAction, pending] = useActionState(saveProperty.bind(null, propertyId), initialState);
  const e = state.errors;

  const text = (name: keyof PropertyFormInitial, label: string, opts: { hint?: string; placeholder?: string; type?: string; className?: string } = {}) => (
    <Field name={name} label={label} hint={opts.hint} error={e[name]} className={opts.className}>
      <Input {...a11y(name, e[name], opts.hint)} type={opts.type ?? "text"} defaultValue={initial[name] as string} placeholder={opts.placeholder} />
    </Field>
  );
  const area = (name: keyof PropertyFormInitial, label: string, hint?: string, rows = 4) => (
    <Field name={name} label={label} hint={hint} error={e[name]}>
      <Textarea {...a11y(name, e[name], hint)} rows={rows} defaultValue={initial[name] as string} />
    </Field>
  );

  return (
    // Submitted via a transition instead of <form action>: React 19 resets uncontrolled
    // fields after a form action, which would wipe the admin's edits on a validation error.
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="space-y-6"
      noValidate
    >
      <FormSection icon={Building2} title="Basics" description="What staff and guests see first.">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", "Property name", { placeholder: "Appartement Océan" })}
          {text("neighborhood", "Area", { placeholder: "Marina d'Agadir" })}
        </div>
        <Field name="status" label="Status" hint="Only published properties are visible to guests. Archived links show 'page not found'." error={e.status}>
          <SelectField {...a11y("status", e.status)} defaultValue={initial.status} className="max-w-xs">
            <option value="draft">Draft (hidden)</option>
            <option value="published">Published (visible to guests)</option>
            <option value="archived">Archived (link disabled)</option>
          </SelectField>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("welcomeFr", "Welcome title (FR)", { placeholder: "Bienvenue chez vous à Agadir" })}
          {text("welcomeEn", "Welcome title (EN)", { placeholder: "Welcome to your home in Agadir", hint: "Optional — French is used if empty." })}
        </div>
      </FormSection>

      <FormSection icon={Images} title="Photos" description="Phone photos are resized automatically before upload.">
        <ImageUpload name="coverImage" label="Cover photo (top of the guest page)" initial={initial.coverImage} />
        <ImageUpload name="gallery" label="Gallery (up to 6)" initial={initial.gallery} multiple max={6} />
        {(e.coverImage || e.gallery) && <p className="text-sm text-destructive">{e.coverImage ?? e.gallery}</p>}
      </FormSection>

      <FormSection icon={Wifi} title="Essentials" description="Shown on the first screen of the guest page.">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("wifiSsid", "Wi-Fi network")}
          {text("wifiPassword", "Wi-Fi password")}
          {text("checkinTime", "Check-in from", { type: "time" })}
          {text("checkoutTime", "Check-out before", { type: "time" })}
          {text("bedrooms", "Bedrooms", { type: "number" })}
          {text("maxGuests", "Max guests", { type: "number" })}
        </div>
        {text("supportWhatsapp", "Support WhatsApp number", { hint: "Guests' Help button and request follow-ups go to this number. Include the country code.", placeholder: "+212 6…" })}
      </FormSection>

      <FormSection icon={BookOpen} title="Apartment guide" description="One item per line. English is optional; French is shown if a translation is missing.">
        <div className="grid gap-4 sm:grid-cols-2">
          {area("houseRulesFr", "House rules (FR)")}
          {area("houseRulesEn", "House rules (EN)")}
          {area("checkoutStepsFr", "Before you leave (FR)")}
          {area("checkoutStepsEn", "Before you leave (EN)")}
          {area("appliancesFr", "Appliances (FR)")}
          {area("appliancesEn", "Appliances (EN)")}
          {area("parkingFr", "Parking (FR)", undefined, 2)}
          {area("parkingEn", "Parking (EN)", undefined, 2)}
        </div>
        {area("contacts", "Useful contacts", "One per line: Label FR | Label EN | phone — e.g. Police | Police | 19", 4)}
      </FormSection>

      <SaveBar>
        <Button type="submit" disabled={pending} size="lg" className="bg-gold-2 font-semibold text-deep hover:bg-sand">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {propertyId ? "Save changes" : "Create property"}
        </Button>
        {state.message && (
          <p role="status" className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${state.status === "saved" ? "bg-success-soft text-success" : "bg-card text-destructive"}`}>
            {state.status === "saved" && <CheckCircle2 className="size-4" aria-hidden />}
            {state.message}
          </p>
        )}
      </SaveBar>
    </form>
  );
}
