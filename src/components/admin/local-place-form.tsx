"use client";

import { CheckCircle2, Loader2, MapPinned, Save } from "lucide-react";
import { startTransition, useActionState } from "react";
import { saveLocalPlace } from "@/app/admin/local-guide/actions";
import type { SaveState } from "@/app/admin/properties/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LOCAL_PLACE_CATEGORIES, LOCAL_PLACE_CATEGORY_LABEL, type LocalPlaceFormData } from "@/lib/local-places";
import { a11y, Field, FormSection, SaveBar, SelectField } from "./form-field";
import { ImageUpload } from "./image-upload";

const initialState: SaveState = { status: "idle", errors: {}, message: null };
const MAP_HINT = "In Google Maps: open the place, tap Share, copy the link. Apple Maps and OpenStreetMap links work too.";
const EN_HINT = "Optional — French is used if empty.";
const ORDER_HINT = "Lower numbers appear first.";

export function LocalPlaceForm({ place }: { place: (LocalPlaceFormData & { id: string }) | null }) {
  const [state, formAction, pending] = useActionState(saveLocalPlace.bind(null, place?.id ?? null), initialState);
  const e = state.errors;

  return (
    // Submitted via a transition, not <form action>: see ServiceForm (keeps edits on errors).
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="space-y-6"
      noValidate
    >
      <FormSection icon={MapPinned} title="Place" description="Guests see the name, the short text, the area and a button that opens the map.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="category" label="Category" error={e.category}>
            <SelectField {...a11y("category", e.category)} defaultValue={place?.category ?? "restaurant"}>
              {LOCAL_PLACE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {LOCAL_PLACE_CATEGORY_LABEL[c]}
                </option>
              ))}
            </SelectField>
          </Field>
          <Field name="status" label="Status" error={e.status}>
            <SelectField {...a11y("status", e.status)} defaultValue={place?.status ?? "draft"}>
              <option value="draft">Draft (hidden)</option>
              <option value="published">Published</option>
            </SelectField>
          </Field>
          <Field name="sortOrder" label="Display order" hint={ORDER_HINT} error={e.sortOrder}>
            <Input {...a11y("sortOrder", e.sortOrder, ORDER_HINT)} type="number" min={0} max={999} defaultValue={place?.sortOrder ?? 0} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="name" label="Place name" error={e.name}>
            <Input {...a11y("name", e.name)} defaultValue={place?.name} />
          </Field>
          <Field name="area" label="Area" error={e.area}>
            <Input {...a11y("area", e.area)} defaultValue={place?.area ?? ""} placeholder="Marina, Taghazout…" />
          </Field>
          <Field name="descriptionFr" label="Short text (FR)" error={e.descriptionFr}>
            <Textarea {...a11y("descriptionFr", e.descriptionFr)} rows={3} defaultValue={place?.description.fr} />
          </Field>
          <Field name="descriptionEn" label="Short text (EN)" hint={EN_HINT} error={e.descriptionEn}>
            <Textarea {...a11y("descriptionEn", e.descriptionEn, EN_HINT)} rows={3} defaultValue={place?.description.en} />
          </Field>
        </div>
        <Field name="mapUrl" label="Map link" hint={MAP_HINT} error={e.mapUrl}>
          <Input {...a11y("mapUrl", e.mapUrl, MAP_HINT)} type="url" inputMode="url" defaultValue={place?.mapUrl} placeholder="https://maps.app.goo.gl/…" />
        </Field>
        <ImageUpload name="image" label="Photo (optional)" initial={place?.image ? [place.image] : []} />
        {e.image && <p className="text-sm text-destructive">{e.image}</p>}
      </FormSection>

      <SaveBar>
        <Button type="submit" disabled={pending} size="lg" className="bg-gold-2 font-semibold text-deep hover:bg-sand">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {place ? "Save changes" : "Create place"}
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
