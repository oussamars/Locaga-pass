"use client";

import { CheckCircle2, ConciergeBell, ImageIcon, ListChecks, Loader2, Save, Tag } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import type { SaveState } from "@/app/admin/properties/actions";
import { saveService } from "@/app/admin/services/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { a11y, CheckCard, Field, FormSection, SaveBar, SelectField, WithSuffix } from "./form-field";
import { CATEGORY_LABEL, CONSULTATION_BY_DEFAULT, HEALTHCARE_CATEGORIES } from "@/lib/categories";
import { ImageUpload } from "./image-upload";

export type ServiceFormInitial = Record<
  | "category" | "provider" | "titleFr" | "titleEn" | "summaryFr" | "summaryEn" | "descriptionFr" | "descriptionEn"
  | "inclusionsFr" | "inclusionsEn" | "priceUnit" | "price" | "discount" | "margin" | "status" | "sortOrder" | "durationHours" | "seats" | "gearbox",
  string
> & { image: string[]; featured: boolean; airConditioning: boolean; consultation: boolean };

const initialState: SaveState = { status: "idle", errors: {}, message: null };

export function ServiceForm({ serviceId, initial }: { serviceId: string | null; initial: ServiceFormInitial }) {
  const [state, formAction, pending] = useActionState(saveService.bind(null, serviceId), initialState);
  const [category, setCategory] = useState(initial.category);
  const [priceUnit, setPriceUnit] = useState(initial.priceUnit);
  const [consultation, setConsultation] = useState(initial.consultation);
  const changeCategory = (next: string) => {
    setCategory(next);
    // A NEW service in a medical category starts as a consultation request; an existing
    // service keeps the staff's choice.
    if (serviceId === null) setConsultation((CONSULTATION_BY_DEFAULT as readonly string[]).includes(next));
  };
  const e = state.errors;

  const text = (name: keyof ServiceFormInitial, label: string, opts: { hint?: string; placeholder?: string; type?: string; suffix?: string } = {}) => {
    const input = <Input {...a11y(name, e[name], opts.hint)} type={opts.type ?? "text"} defaultValue={initial[name] as string} placeholder={opts.placeholder} />;
    return (
      <Field name={name} label={label} hint={opts.hint} error={e[name]}>
        {opts.suffix ? <WithSuffix suffix={opts.suffix}>{input}</WithSuffix> : input}
      </Field>
    );
  };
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
      <FormSection icon={ConciergeBell} title="Service">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="category" label="Category" error={e.category}>
            <SelectField {...a11y("category", e.category)} value={category} onChange={(ev) => changeCategory(ev.target.value)}>
              <option value="activity">Activity / excursion</option>
              <option value="car_rental">Car rental</option>
              <option value="transfer">Transfer</option>
              <option value="home_service">Home service</option>
              <optgroup label="Healthcare">
                {HEALTHCARE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </optgroup>
              <option value="beauty">{CATEGORY_LABEL.beauty}</option>
            </SelectField>
          </Field>
          {text("provider", "Provider", { placeholder: "AgadirVisit, LOCAGA Cars…" })}
          <Field name="status" label="Status" error={e.status}>
            <SelectField {...a11y("status", e.status)} defaultValue={initial.status}>
              <option value="draft">Draft (hidden)</option>
              <option value="published">Published</option>
            </SelectField>
          </Field>
        </div>
        {([...HEALTHCARE_CATEGORIES, "beauty"] as readonly string[]).includes(category) && (
          <div className="space-y-1.5">
            <CheckCard name="consultation" checked={consultation} onCheckedChange={setConsultation}>
              Medical consultation request
            </CheckCard>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ticked: guests choose an appointment type, a time and a language, with no free-text message (no health details). The page says suitability and final price are confirmed by the
              practitioner. Untick for ordinary beauty treatments.
            </p>
          </div>
        )}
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

      <FormSection icon={Tag} title="Price" description="Shown to guests as “from …”. The final price is set when completing a request.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="priceUnit" label="Price unit" error={e.priceUnit}>
            <SelectField {...a11y("priceUnit", e.priceUnit)} value={priceUnit} onChange={(ev) => setPriceUnit(ev.target.value)}>
              <option value="per_person">Per person</option>
              <option value="per_day">Per day</option>
              <option value="per_trip">Per trip</option>
              <option value="flat">Flat price</option>
              <option value="on_request">On request (no price)</option>
            </SelectField>
          </Field>
          {priceUnit !== "on_request" && text("price", "Price from (MAD)", { placeholder: "380", hint: "e.g. 380 or 1 250,50", suffix: "MAD" })}
          {priceUnit !== "on_request" &&
            text("discount", "LOCAGA discount (%)", {
              placeholder: "0",
              suffix: "%",
              hint: "Optional, up to 50. Guests see the normal price struck through, the discounted price and a “−10 % avec LOCAGA” badge.",
            })}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {text("margin", "LOCAGA margin (%)", {
            placeholder: "e.g. 20",
            suffix: "%",
            hint: "Internal, never shown to guests. The share of what the guest pays that LOCAGA keeps (100 for LOCAGA's own services). Used for earnings in Analytics.",
          })}
        </div>
      </FormSection>

      <FormSection icon={ListChecks} title="Facts shown as chips" description="Optional details guests see on the service page.">
        <div className="grid gap-4 sm:grid-cols-3">
          {text("durationHours", "Duration (hours)", { type: "number" })}
          {category === "car_rental" && (
            <>
              {text("seats", "Seats", { type: "number" })}
              <Field name="gearbox" label="Gearbox" error={e.gearbox}>
                <SelectField {...a11y("gearbox", e.gearbox)} defaultValue={initial.gearbox}>
                  <option value="">—</option>
                  <option value="manual">Manual</option>
                  <option value="automatic">Automatic</option>
                </SelectField>
              </Field>
              <div className="self-end">
                <CheckCard name="airConditioning" defaultChecked={initial.airConditioning}>
                  Air conditioning
                </CheckCard>
              </div>
            </>
          )}
        </div>
      </FormSection>

      <FormSection icon={ImageIcon} title="Photo & display">
        <ImageUpload name="image" label="Photo" initial={initial.image} />
        {e.image && <p className="text-sm text-destructive">{e.image}</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          {text("sortOrder", "Display order", { type: "number", hint: "Lower numbers appear first." })}
          <div className="self-center sm:col-span-2">
            <CheckCard name="featured" defaultChecked={initial.featured}>
              Featured (“Coup de cœur” on the guest home)
            </CheckCard>
          </div>
        </div>
      </FormSection>

      <SaveBar>
        <Button type="submit" disabled={pending} size="lg" className="bg-gold-2 font-semibold text-deep hover:bg-sand">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {serviceId ? "Save changes" : "Create service"}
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
