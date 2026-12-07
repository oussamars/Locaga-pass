"use client";

import { CheckCircle2, Loader2, Save } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import type { SaveState } from "@/app/admin/properties/actions";
import { saveService } from "@/app/admin/services/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { a11y, Field, FormSection, selectClass } from "./form-field";
import { ImageUpload } from "./image-upload";

export type ServiceFormInitial = Record<
  | "category" | "provider" | "titleFr" | "titleEn" | "summaryFr" | "summaryEn" | "descriptionFr" | "descriptionEn"
  | "inclusionsFr" | "inclusionsEn" | "priceUnit" | "price" | "discount" | "status" | "sortOrder" | "durationHours" | "seats" | "gearbox",
  string
> & { image: string[]; featured: boolean; airConditioning: boolean };

const initialState: SaveState = { status: "idle", errors: {}, message: null };

export function ServiceForm({ serviceId, initial }: { serviceId: string | null; initial: ServiceFormInitial }) {
  const [state, formAction, pending] = useActionState(saveService.bind(null, serviceId), initialState);
  const [category, setCategory] = useState(initial.category);
  const [priceUnit, setPriceUnit] = useState(initial.priceUnit);
  const e = state.errors;

  const text = (name: keyof ServiceFormInitial, label: string, opts: { hint?: string; placeholder?: string; type?: string } = {}) => (
    <Field name={name} label={label} hint={opts.hint} error={e[name]}>
      <Input {...a11y(name, e[name], opts.hint)} type={opts.type ?? "text"} defaultValue={initial[name] as string} placeholder={opts.placeholder} />
    </Field>
  );
  const area = (name: keyof ServiceFormInitial, label: string, hint?: string, rows = 3) => (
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
      <FormSection title="Service">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="category" label="Category" error={e.category}>
            <select {...a11y("category", e.category)} value={category} onChange={(ev) => setCategory(ev.target.value)} className={selectClass}>
              <option value="activity">Activity / excursion</option>
              <option value="car_rental">Car rental</option>
              <option value="transfer">Transfer</option>
              <option value="home_service">Home service</option>
            </select>
          </Field>
          {text("provider", "Provider", { placeholder: "AgadirVisit, LOCAGA Cars…" })}
          <Field name="status" label="Status" error={e.status}>
            <select {...a11y("status", e.status)} defaultValue={initial.status} className={selectClass}>
              <option value="draft">Draft (hidden)</option>
              <option value="published">Published</option>
            </select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("titleFr", "Title (FR)")}
          {text("titleEn", "Title (EN)", { hint: "Optional — French is used if empty." })}
          {text("summaryFr", "Short line (FR)", { placeholder: "2 h · prise en charge" })}
          {text("summaryEn", "Short line (EN)", { placeholder: "2 h · pick-up" })}
          {area("descriptionFr", "Description (FR)")}
          {area("descriptionEn", "Description (EN)")}
          {area("inclusionsFr", "Included (FR)", "One item per line.")}
          {area("inclusionsEn", "Included (EN)", "One item per line.")}
        </div>
      </FormSection>

      <FormSection title="Price" description="Shown to guests as “from …”. The final price is set when completing a request.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="priceUnit" label="Price unit" error={e.priceUnit}>
            <select {...a11y("priceUnit", e.priceUnit)} value={priceUnit} onChange={(ev) => setPriceUnit(ev.target.value)} className={selectClass}>
              <option value="per_person">Per person</option>
              <option value="per_day">Per day</option>
              <option value="per_trip">Per trip</option>
              <option value="flat">Flat price</option>
              <option value="on_request">On request (no price)</option>
            </select>
          </Field>
          {priceUnit !== "on_request" && text("price", "Price from (MAD)", { placeholder: "380", hint: "e.g. 380 or 1 250,50" })}
          {priceUnit !== "on_request" &&
            text("discount", "LOCAGA discount (%)", {
              placeholder: "0",
              hint: "Optional, up to 50. Guests see the normal price struck through, the discounted price and a “−10 % avec LOCAGA” badge.",
            })}
        </div>
      </FormSection>

      <FormSection title="Facts shown as chips" description="Optional details guests see on the service page.">
        <div className="grid gap-4 sm:grid-cols-3">
          {text("durationHours", "Duration (hours)", { type: "number" })}
          {category === "car_rental" && (
            <>
              {text("seats", "Seats", { type: "number" })}
              <Field name="gearbox" label="Gearbox" error={e.gearbox}>
                <select {...a11y("gearbox", e.gearbox)} defaultValue={initial.gearbox} className={selectClass}>
                  <option value="">—</option>
                  <option value="manual">Manual</option>
                  <option value="automatic">Automatic</option>
                </select>
              </Field>
              <label className="flex items-center gap-2 self-end pb-2 text-sm">
                <input type="checkbox" name="airConditioning" defaultChecked={initial.airConditioning} className="size-4 accent-primary" /> Air conditioning
              </label>
            </>
          )}
        </div>
      </FormSection>

      <FormSection title="Photo & display">
        <ImageUpload name="image" label="Photo" initial={initial.image} />
        {e.image && <p className="text-sm text-destructive">{e.image}</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          {text("sortOrder", "Display order", { type: "number", hint: "Lower numbers appear first." })}
          <label className="flex items-center gap-2 self-center text-sm">
            <input type="checkbox" name="featured" defaultChecked={initial.featured} className="size-4 accent-primary" /> Featured (“Coup de cœur” on the guest home)
          </label>
        </div>
      </FormSection>

      <div className="sticky bottom-0 z-10 -mx-6 flex items-center gap-3 border-t bg-background/95 px-6 py-3 backdrop-blur">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {serviceId ? "Save changes" : "Create service"}
        </Button>
        {state.message && (
          <p role="status" className={`flex items-center gap-1.5 text-sm ${state.status === "saved" ? "text-emerald-700" : "text-destructive"}`}>
            {state.status === "saved" && <CheckCircle2 className="size-4" aria-hidden />}
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
