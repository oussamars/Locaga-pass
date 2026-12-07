"use client";

import { AlertCircle, Loader2, Minus, Plus, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { submitServiceRequest, type RequestFormState } from "@/app/p/[slug]/services/[serviceId]/actions";
import { formatMad } from "@/lib/money";
import { REQUEST_FIELDS, addDays, daysBetween, estimateBreakdown, type PriceUnit, type ServiceCategory } from "@/lib/request-input";

const inputClass =
  "mt-1.5 block min-h-12 w-full rounded-2xl border border-line bg-surface px-4 text-base text-ink placeholder:text-muted-foreground focus:border-primary focus:outline-2 focus:outline-primary/20 aria-invalid:border-destructive";

const initialState: RequestFormState = { status: "idle", errors: {}, values: {} };

/**
 * Guest request form. The live estimate here is only a hint; the server recomputes it
 * from the catalogue and never trusts amounts from the browser.
 */
export function RequestForm({
  slug,
  serviceId,
  category,
  priceFromMinor,
  priceUnit,
  discountBps = 0,
  today,
}: {
  slug: string;
  serviceId: string;
  category: ServiceCategory;
  priceFromMinor: number | null;
  priceUnit: PriceUnit;
  discountBps?: number;
  today: string;
}) {
  const t = useTranslations("request");
  const locale = useLocale();
  const action = submitServiceRequest.bind(null, slug, serviceId);
  const [state, formAction, pending] = useActionState(action, initialState);
  const rules = REQUEST_FIELDS[category];

  const [startDate, setStartDate] = useState(state.values.startDate || today);
  const [endDate, setEndDate] = useState(state.values.endDate || addDays(today, 2));
  const [people, setPeople] = useState(Number(state.values.participants) || 2);

  // Same function as the server (which recomputes it from the catalogue on submit).
  const breakdown = estimateBreakdown(
    { priceFromMinor, priceUnit, discountBps },
    { startDate, endDate: rules.endDate ? endDate : null, participants: rules.participants ? people : null },
  );
  const estimate = breakdown?.final ?? null;
  const saving = breakdown && breakdown.list > breakdown.final ? breakdown.list - breakdown.final : 0;
  const mad = (minor: number) => formatMad(minor, { cents: minor % 100 !== 0 });
  const rentalDays = rules.endDate && endDate >= startDate ? Math.max(1, daysBetween(startDate, endDate)) : null;

  const err = (field: keyof RequestFormState["errors"]) => {
    const code = state.errors[field];
    return code ? (
      <p id={`${field}-error`} className="mt-1 text-sm text-destructive">
        {t(`errors.${code}`)}
      </p>
    ) : null;
  };
  const invalid = (field: keyof RequestFormState["errors"]) =>
    state.errors[field] ? { "aria-invalid": true as const, "aria-describedby": `${field}-error` } : {};

  const banner =
    state.status === "invalid" ? t("fixErrors") : state.status === "rate_limited" ? t("rateLimited") : state.status === "unavailable" ? t("unavailable") : state.status === "error" ? t("serverError") : null;

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {banner && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {banner}
        </p>
      )}

      <div className={rules.endDate || rules.participants ? "grid grid-cols-2 gap-3" : ""}>
        <label className="block text-sm font-semibold">
          {rules.endDate ? t("pickupDate") : t("date")}
          <input type="date" name="startDate" required min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} {...invalid("startDate")} />
          {err("startDate")}
        </label>
        {rules.endDate && (
          <label className="block text-sm font-semibold">
            {t("returnDate")}
            <input type="date" name="endDate" required min={startDate || today} value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} {...invalid("endDate")} />
            {err("endDate")}
          </label>
        )}
        {rules.participants && (
          <div className="text-sm font-semibold">
            <span id="people-label">{category === "transfer" ? t("passengers") : t("participants")}</span>
            <input type="hidden" name="participants" value={people} />
            <div role="group" aria-labelledby="people-label" className="mt-1.5 flex min-h-12 items-center justify-between rounded-2xl border border-line bg-surface px-1.5">
              <button type="button" aria-label={t("decrease")} disabled={people <= 1} onClick={() => setPeople((p) => Math.max(1, p - 1))} className="grid size-10 place-items-center rounded-full hover:bg-surface-2 disabled:opacity-40">
                <Minus className="size-4" aria-hidden />
              </button>
              <output aria-live="polite" className="text-base font-bold tabular-nums">
                {people}
              </output>
              <button type="button" aria-label={t("increase")} disabled={people >= rules.maxParticipants} onClick={() => setPeople((p) => Math.min(rules.maxParticipants, p + 1))} className="grid size-10 place-items-center rounded-full hover:bg-surface-2 disabled:opacity-40">
                <Plus className="size-4" aria-hidden />
              </button>
            </div>
            {err("participants")}
          </div>
        )}
      </div>

      <label className="block text-sm font-semibold">
        {t("name")}
        <input type="text" name="guestName" autoComplete="name" required maxLength={80} placeholder={t("namePlaceholder")} defaultValue={state.values.guestName} className={inputClass} {...invalid("guestName")} />
        {err("guestName")}
      </label>

      <label className="block text-sm font-semibold">
        {t("phone")}
        <input type="tel" name="guestPhone" autoComplete="tel" inputMode="tel" required maxLength={25} placeholder="+33 6 12 34 56 78" defaultValue={state.values.guestPhone} className={inputClass} {...invalid("guestPhone")} />
        {err("guestPhone") ?? <p className="mt-1 text-xs font-normal text-muted-foreground">{t("phoneHint")}</p>}
      </label>

      <label className="block text-sm font-semibold">
        {t("email")} <span className="font-normal text-muted-foreground">{t("optional")}</span>
        <input type="email" name="guestEmail" autoComplete="email" maxLength={254} defaultValue={state.values.guestEmail} className={inputClass} {...invalid("guestEmail")} />
        {err("guestEmail")}
      </label>

      <label className="block text-sm font-semibold">
        {t("notes")} <span className="font-normal text-muted-foreground">{t("optional")}</span>
        <textarea name="notes" rows={2} maxLength={500} placeholder={t(`notesPlaceholder_${category}`)} defaultValue={state.values.notes} className={`${inputClass} py-3`} {...invalid("notes")} />
        {err("notes")}
      </label>

      {/* Honeypot: hidden from people and assistive tech, tempting for bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      {saving > 0 && (
        <p className="rounded-2xl bg-sunset/10 px-4 py-3 text-sm font-semibold text-ink" data-testid="saving-note" aria-live="polite">
          {t("saving", { amount: mad(saving), percent: new Intl.NumberFormat(locale === "en" ? "en-GB" : "fr-FR", { maximumFractionDigits: 2 }).format(discountBps / 100) })}
        </p>
      )}

      <p className="text-xs text-muted-foreground">{t("note")}</p>

      {/* Fixed, thumb-reachable summary + submit */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 whitespace-nowrap">
            <p className="text-xs text-muted-foreground">
              {t("estimate")}
              {rules.participants && ` · ${t("estimateFor", { count: people })}`}
              {rentalDays !== null && ` · ${t("estimateDays", { count: rentalDays })}`}
            </p>
            <p className="text-xl font-bold tabular-nums">
              {estimate === null ? (
                t("onRequest")
              ) : (
                <>
                  {saving > 0 && breakdown && (
                    <>
                      <span className="sr-only">{t("normalPrice")} </span>
                      <del className="mr-1.5 text-sm font-semibold text-muted-foreground" data-testid="estimate-list">{mad(breakdown.list)}</del>
                    </>
                  )}
                  <span data-testid="estimate-final">{mad(estimate)}</span>
                </>
              )}
            </p>
          </div>
          <button type="submit" disabled={pending} className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-primary px-6 font-bold whitespace-nowrap text-on-primary hover:bg-primary-hover disabled:opacity-70">
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
            {pending ? t("submitting") : t("submit")}
          </button>
        </div>
      </div>
    </form>
  );
}
