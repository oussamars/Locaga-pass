"use client";

import { Minus, Plus, Send } from "lucide-react";
import { useState } from "react";

/*
 * M1 MOCK of the request form: UI only, nothing is submitted.
 * In M4 the server recomputes the estimate from the database — the client never sends a price.
 */
const PRICE_PER_PERSON_MAD = 550;
// fr-FR grouping ("1 100") reads naturally for MAD amounts; the fr-MA locale renders "1.100".
const fmt = new Intl.NumberFormat("fr-FR");

const inputClass =
  "mt-1.5 block min-h-12 w-full rounded-2xl border border-line bg-surface px-4 text-base text-ink placeholder:text-muted-foreground focus:border-primary focus:outline-2 focus:outline-primary/20";

export function RequestFormMock() {
  const [people, setPeople] = useState(2);

  return (
    <form className="space-y-4" onSubmit={(e) => e.preventDefault()} aria-describedby="request-note">
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">
          Date
          <input type="date" defaultValue="2026-12-14" className={inputClass} />
        </label>
        <div className="text-sm font-semibold">
          <span id="people-label">Personnes</span>
          <div className="mt-1.5 flex min-h-12 items-center justify-between rounded-2xl border border-line bg-surface px-1.5" role="group" aria-labelledby="people-label">
            <button type="button" aria-label="Retirer une personne" onClick={() => setPeople((p) => Math.max(1, p - 1))} className="grid size-10 place-items-center rounded-full hover:bg-surface-2">
              <Minus className="size-4" aria-hidden />
            </button>
            <output aria-live="polite" className="text-base font-bold tabular-nums">{people}</output>
            <button type="button" aria-label="Ajouter une personne" onClick={() => setPeople((p) => Math.min(12, p + 1))} className="grid size-10 place-items-center rounded-full hover:bg-surface-2">
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
      <label className="block text-sm font-semibold">
        Votre nom
        <input type="text" autoComplete="name" placeholder="Prénom Nom" className={inputClass} />
      </label>
      <label className="block text-sm font-semibold">
        WhatsApp
        <input type="tel" autoComplete="tel" inputMode="tel" placeholder="+33 6 12 34 56 78" className={inputClass} />
      </label>
      <label className="block text-sm font-semibold">
        Message <span className="font-normal text-muted-foreground">(facultatif)</span>
        <textarea rows={2} placeholder="Heure souhaitée, questions…" className={`${inputClass} py-3`} />
      </label>

      <p id="request-note" className="pb-4 text-xs text-muted-foreground">
        Ceci est une demande, pas une réservation. Prix final et disponibilité confirmés sur WhatsApp · paiement sur place.
      </p>

      {/* Fixed summary + CTA, always reachable by the thumb */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 whitespace-nowrap">
            <p className="text-xs text-muted-foreground">Estimation · {people} pers.</p>
            <p className="text-xl font-bold tabular-nums">{fmt.format(people * PRICE_PER_PERSON_MAD)} MAD</p>
          </div>
          <button type="submit" className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-primary px-5 font-bold whitespace-nowrap text-on-primary hover:bg-primary-hover">
            <Send className="size-4" aria-hidden /> Envoyer
          </button>
        </div>
      </div>
    </form>
  );
}
