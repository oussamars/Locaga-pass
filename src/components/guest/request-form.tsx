"use client";

import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  Languages,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquareText,
  Minus,
  Plane,
  Plus,
  Send,
  ShieldCheck,
  Stethoscope,
  Tag,
  User,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  submitServiceRequest,
  type RequestFormState,
} from "@/app/p/[slug]/services/[serviceId]/actions";
import { ApproxPrice } from "@/components/guest/approx-price";
import {
  PREFERRED_TIMES,
  SPOKEN_LANGUAGES,
  TRANSFER_DIRECTIONS,
  appointmentTypesFor,
} from "@/lib/appointment";
import { DEFAULT_CURRENCY, type Currency } from "@/lib/currency";
import { formatMad } from "@/lib/money";
import {
  addDays,
  daysBetween,
  estimateBreakdown,
  requestFieldsFor,
  type PriceUnit,
  type ServiceCategory,
} from "@/lib/request-input";

const inputClass =
  "block min-h-12 w-full rounded-2xl border border-line bg-surface pr-4 pl-11 text-base text-ink shadow-[0_1px_2px_rgb(8_54_82/0.05)] transition-colors placeholder:text-muted-foreground hover:border-gold/60 focus:border-primary focus:outline-3 focus:outline-primary/15 aria-invalid:border-destructive";

/** Dates have no left icon (the phone's picker shows its own) and need every pixel in a half-width column. */
// iOS Safari gives date inputs an intrinsic minimum width and centres the value; without
// min-w-0 / appearance-none the field overflows its column (it overlapped the next field).
const dateClass = `${inputClass.replace("pr-4 pl-11", "px-4")} mt-1.5 h-12 min-w-0 appearance-none py-0 text-left leading-[3rem] [&::-webkit-date-and-time-value]:text-left`;

const barButtonClass =
  "inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary font-bold whitespace-nowrap text-on-primary shadow-[0_10px_24px_-10px_rgb(8_54_82/0.8)] transition-transform hover:bg-primary-hover active:scale-[0.98] disabled:opacity-70";

/** Field icon at the left edge of the input (decorative: the label names the field). */
function WithIcon({
  icon: Icon,
  tone = "text-accent-ink",
  children,
}: {
  icon: LucideIcon;
  tone?: string;
  children: ReactNode;
}) {
  return (
    <span className="relative mt-1.5 block">
      <Icon
        className={`pointer-events-none absolute top-[1.5rem] left-4 size-[1.1rem] -translate-y-1/2 ${tone}`}
        aria-hidden
      />
      {children}
    </span>
  );
}

/** Anchor of step 1: where the "Choose a date" button leads. */
const FORM_START = "request-start";
/** A second tap this soon after "Choose a date" is a double tap, not a wish to send. */
const DOUBLE_TAP_MS = 700;

const noSubscription = () => () => {};
/** False in the server's HTML and while hydrating, then true. */
const useHydrated = () =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";

/** Numbered step (booking-widget pattern): navy disc with a gold number, then the fields in a sand panel. */
function Step({
  id,
  n,
  title,
  children,
}: {
  id?: string;
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <fieldset id={id} className="scroll-mt-4 space-y-3">
      <legend className="mb-3 flex items-center gap-2.5 text-base font-bold">
        <span
          className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-gold-2"
          aria-hidden
        >
          {n}
        </span>
        {title}
      </legend>
      <div className="space-y-4 rounded-[1.25rem] bg-surface-2/70 p-3">
        {children}
      </div>
    </fieldset>
  );
}

const initialState: RequestFormState = {
  status: "idle",
  errors: {},
  values: {},
};

/**
 * Guest request form. The live estimate here is only a hint; the server recomputes it
 * from the catalogue and never trusts amounts from the browser.
 */
export function RequestForm({
  slug,
  serviceId,
  category,
  consultation = false,
  priceFromMinor,
  priceUnit,
  discountBps = 0,
  today,
  currency = DEFAULT_CURRENCY,
}: {
  slug: string;
  serviceId: string;
  category: ServiceCategory;
  /** Medical consultation request: fixed choices instead of a free-text message. */
  consultation?: boolean;
  priceFromMinor: number | null;
  priceUnit: PriceUnit;
  discountBps?: number;
  today: string;
  /** Adds an approximate amount next to the MAD estimate; requests stay in MAD. */
  currency?: Currency;
}) {
  const t = useTranslations("request");
  const locale = useLocale();
  const action = submitServiceRequest.bind(null, slug, serviceId);
  const [state, formAction, pending] = useActionState(action, initialState);
  const rules = requestFieldsFor(category);

  // The fixed button is "Choose a date" (scrolls to step 1) until the form has been on
  // screen once, then the real submit for good: scrolling back up doesn't change it again.
  const formRef = useRef<HTMLFormElement>(null);
  const tappedAt = useRef<number | null>(null);
  const hydrated = useHydrated();
  const [reached, setReached] = useState(false);
  const canSubmit = reached || state.status !== "idle";

  useEffect(() => {
    const form = formRef.current;
    if (canSubmit || !form) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        setReached(true);
        // Focus here, not in the tap handler: iOS can open the date picker when a tap
        // focuses a date field directly. preventScroll keeps the smooth scroll going.
        if (tappedAt.current !== null)
          form
            .querySelector<HTMLElement>(
              `#${FORM_START} :is(select, input:not([type="hidden"]))`,
            )
            ?.focus({ preventScroll: true });
      },
      // The bottom third doesn't count: the fixed bar covers part of it.
      { rootMargin: "0px 0px -35% 0px" },
    );
    observer.observe(form);
    return () => observer.disconnect();
  }, [canSubmit]);

  // After a refused submission, bring the first wrong field (or the message) on screen:
  // the guest pressed a fixed button and may be far from it.
  useEffect(() => {
    if (state.status === "idle") return;
    const field = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    field?.focus({ preventScroll: true });
    const target = field ?? formRef.current?.querySelector('[role="alert"]');
    target?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
  }, [state]);

  const [startDate, setStartDate] = useState(state.values.startDate || today);
  const [endDate, setEndDate] = useState(
    state.values.endDate || addDays(today, 2),
  );
  const [direction, setDirection] = useState(state.values.transferDirection);
  const [people, setPeople] = useState(Number(state.values.participants) || 2);

  // Same function as the server (which recomputes it from the catalogue on submit).
  const breakdown = estimateBreakdown(
    { priceFromMinor, priceUnit, discountBps },
    {
      startDate,
      endDate: rules.endDate ? endDate : null,
      participants: rules.participants ? people : null,
    },
  );
  const estimate = breakdown?.final ?? null;
  const saving =
    breakdown && breakdown.list > breakdown.final
      ? breakdown.list - breakdown.final
      : 0;
  const mad = (minor: number) => formatMad(minor, { cents: minor % 100 !== 0 });
  const rentalDays =
    rules.endDate && endDate >= startDate
      ? Math.max(1, daysBetween(startDate, endDate))
      : null;

  const err = (field: keyof RequestFormState["errors"]) => {
    const code = state.errors[field];
    return code ? (
      <p id={`${field}-error`} className="mt-1 text-sm text-destructive">
        {t(`errors.${code}`)}
      </p>
    ) : null;
  };
  const invalid = (field: keyof RequestFormState["errors"]) =>
    state.errors[field]
      ? { "aria-invalid": true as const, "aria-describedby": `${field}-error` }
      : {};

  /** Native select from a fixed list. */
  const choice = (
    name: "appointmentType" | "preferredTime" | "language" | "transferDirection",
    icon: LucideIcon,
    options: Array<{ value: string; label: string }>,
    {
      fallback = "",
      label = t(name),
      onChange,
    }: {
      fallback?: string;
      label?: string;
      onChange?: (value: string) => void;
    } = {},
  ) => {
    const value = state.values[name] || fallback;
    return (
      <label className="block text-sm font-semibold">
        {label}
        <WithIcon icon={icon}>
          {/* key: React 19 resets the form after submit and a <select> would lose its
              choice; remounting makes the submitted value the new default. */}
          <select
            key={value}
            name={name}
            required
            defaultValue={value}
            onChange={onChange && ((e) => onChange(e.target.value))}
            className={`${inputClass} appearance-none pr-10`}
            {...invalid(name)}
          >
            <option value="" disabled>
              {t("choose")}
            </option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-[1.5rem] right-4 size-4 -translate-y-1/2 text-accent-ink"
            aria-hidden
          />
        </WithIcon>
        {err(name)}
      </label>
    );
  };

  const scrollLabel = (
    <>
      <CalendarDays className="size-4 shrink-0" aria-hidden />
      {t(consultation ? "chooseAppointment" : "chooseDate")}
    </>
  );

  const banner =
    state.status === "invalid"
      ? t("fixErrors")
      : state.status === "rate_limited"
        ? t("rateLimited")
        : state.status === "unavailable"
          ? t("unavailable")
          : state.status === "error"
            ? t("serverError")
            : null;

  return (
    <form
      ref={formRef}
      action={formAction}
      // Reaching a field by keyboard or autofill counts as having seen the form.
      onFocus={(e) => {
        if (e.target.matches("input, select, textarea")) setReached(true);
      }}
      className="space-y-6"
      noValidate
    >
      {banner && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{" "}
          {banner}
        </p>
      )}

      <Step
        id={FORM_START}
        n={1}
        title={t(consultation ? "stepAppointment" : "stepWhen")}
      >
        <div className={"grid gap-4"}>
          {consultation &&
            choice(
              "appointmentType",
              Stethoscope,
              appointmentTypesFor(category).map((v) => ({
                value: v,
                label: t(`type_${v}`),
              })),
            )}
          <label className="block text-sm font-semibold">
            {rules.endDate
              ? t("pickupDate")
              : t("date")}
            <input
              type="date"
              name="startDate"
              required
              min={today}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={dateClass}
              {...invalid("startDate")}
            />

            {err("startDate")}
          </label>
          {rules.endDate && (
            <label className="block text-sm font-semibold">
              {t("returnDate")}
              <input
                type="date"
                name="endDate"
                required
                min={startDate || today}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={dateClass}
                {...invalid("endDate")}
              />

              {err("endDate")}
            </label>
          )}
          {rules.preferredTime &&
            !consultation &&
            choice(
              "preferredTime",
              CalendarClock,
              PREFERRED_TIMES.map((v) => ({ value: v, label: t(`time_${v}`) })),
              { label: t("preferredMoment") },
            )}
          {rules.flight && (
            <>
              {choice(
                "transferDirection",
                Plane,
                TRANSFER_DIRECTIONS.map((v) => ({
                  value: v,
                  label: t(`direction_${v}`),
                })),
                { onChange: setDirection },
              )}
              <label className="block text-sm font-semibold">
                {t(
                  direction === "arrival"
                    ? "landingTime"
                    : direction === "departure"
                      ? "takeoffTime"
                      : "flightTime",
                )}
                <input
                  type="time"
                  name="flightTime"
                  required
                  defaultValue={state.values.flightTime}
                  className={dateClass}
                  {...invalid("flightTime")}
                />
                {err("flightTime")}
              </label>
              <label className="block text-sm font-semibold">
                {t("flightNumber")}{" "}
                <span className="font-normal text-muted-foreground">
                  {t("optional")}
                </span>
                <WithIcon icon={Plane}>
                  <input
                    type="text"
                    name="flightNumber"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={12}
                    placeholder="AT430"
                    defaultValue={state.values.flightNumber}
                    className={inputClass}
                    {...invalid("flightNumber")}
                  />
                </WithIcon>
                {err("flightNumber")}
              </label>
            </>
          )}
          {rules.participants && (
            <div className="text-sm font-semibold">
              <span id="people-label">
                {category === "transfer" ? t("passengers") : t("participants")}
              </span>
              <input type="hidden" name="participants" value={people} />
              <div
                role="group"
                aria-labelledby="people-label"
                className="mt-1.5 flex min-h-12 items-center justify-between rounded-2xl border border-line bg-surface px-1.5 shadow-[0_1px_2px_rgb(8_54_82/0.05)]"
              >
                <button
                  type="button"
                  aria-label={t("decrease")}
                  disabled={people <= 1}
                  onClick={() => setPeople((p) => Math.max(1, p - 1))}
                  className="grid size-9 place-items-center rounded-full bg-primary text-on-primary transition-colors hover:bg-primary-hover disabled:bg-surface-2 disabled:text-muted-foreground"
                >
                  <Minus className="size-4" aria-hidden />
                </button>
                <output
                  aria-live="polite"
                  className="text-lg font-bold tabular-nums"
                >
                  {people}
                </output>
                <button
                  type="button"
                  aria-label={t("increase")}
                  disabled={people >= rules.maxParticipants}
                  onClick={() =>
                    setPeople((p) => Math.min(rules.maxParticipants, p + 1))
                  }
                  className="grid size-9 place-items-center rounded-full bg-primary text-on-primary transition-colors hover:bg-primary-hover disabled:bg-surface-2 disabled:text-muted-foreground"
                >
                  <Plus className="size-4" aria-hidden />
                </button>
              </div>
              {err("participants")}
            </div>
          )}
          {consultation && (
            <>
              {choice(
                "preferredTime",
                CalendarClock,
                PREFERRED_TIMES.map((v) => ({
                  value: v,
                  label: t(`time_${v}`),
                })),
              )}
              {choice(
                "language",
                Languages,
                SPOKEN_LANGUAGES.map((v) => ({
                  value: v,
                  label: t(`language_${v}`),
                })),
                { fallback: locale === "en" ? "en" : "fr" },
              )}
              <p
                className="text-xs leading-relaxed text-muted-foreground"
                data-testid="no-medical-details"
              >
                {t("noMedicalDetails")}
              </p>
            </>
          )}
        </div>
      </Step>

      <Step n={2} title={t("stepContact")}>
        <label className="block text-sm font-semibold">
          {t("name")}
          <WithIcon icon={User}>
            <input
              type="text"
              name="guestName"
              autoComplete="name"
              required
              maxLength={80}
              placeholder={t("namePlaceholder")}
              defaultValue={state.values.guestName}
              className={inputClass}
              {...invalid("guestName")}
            />
          </WithIcon>
          {err("guestName")}
        </label>

        <label className="block text-sm font-semibold">
          {t("phone")}
          <WithIcon icon={MessageCircle} tone="text-whatsapp">
            <input
              type="tel"
              name="guestPhone"
              autoComplete="tel"
              inputMode="tel"
              required
              maxLength={25}
              placeholder="+33 6 12 34 56 78"
              defaultValue={state.values.guestPhone}
              className={inputClass}
              {...invalid("guestPhone")}
            />
          </WithIcon>
          {err("guestPhone") ?? (
            <p className="mt-1 text-xs font-normal text-muted-foreground">
              {t("phoneHint")}
            </p>
          )}
        </label>

        <label className="block text-sm font-semibold">
          {t("email")}{" "}
          <span className="font-normal text-muted-foreground">
            {t("optional")}
          </span>
          <WithIcon icon={Mail}>
            <input
              type="email"
              name="guestEmail"
              autoComplete="email"
              maxLength={254}
              defaultValue={state.values.guestEmail}
              className={inputClass}
              {...invalid("guestEmail")}
            />
          </WithIcon>
          {err("guestEmail")}
        </label>

        {!consultation && (
          <label className="block text-sm font-semibold">
            {t("notes")}{" "}
            <span className="font-normal text-muted-foreground">
              {t("optional")}
            </span>
            <WithIcon icon={MessageSquareText}>
              <textarea
                name="notes"
                rows={2}
                maxLength={500}
                placeholder={t(`notesPlaceholder_${category}`)}
                defaultValue={state.values.notes}
                className={`${inputClass} py-3`}
                {...invalid("notes")}
              />
            </WithIcon>
            {err("notes")}
          </label>
        )}
      </Step>

      {/* Honeypot: hidden from people and assistive tech, tempting for bots. */}
      <div
        aria-hidden
        className="absolute -left-[9999px] h-px w-px overflow-hidden"
      >
        <label>
          Website
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </label>
      </div>

      {saving > 0 && (
        <p
          className="flex items-start gap-3 rounded-2xl border border-sunset/25 bg-sunset/10 px-4 py-3 text-sm font-semibold text-ink"
          data-testid="saving-note"
          aria-live="polite"
        >
          <span
            className="grid size-8 shrink-0 place-items-center rounded-full bg-sunset text-on-sunset"
            aria-hidden
          >
            <Tag className="size-4" />
          </span>
          <span className="pt-1">
            {t("saving", {
              amount: mad(saving),
              percent: new Intl.NumberFormat(
                locale === "en" ? "en-GB" : "fr-FR",
                { maximumFractionDigits: 2 },
              ).format(discountBps / 100),
            })}
          </span>
        </p>
      )}

      <p className="flex items-start gap-2.5 rounded-2xl border border-line px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck
          className="mt-0.5 size-4 shrink-0 text-success"
          aria-hidden
        />
        {t(consultation ? "consultationNote" : "note")}
      </p>

      {/* Without JavaScript the fixed link never becomes "Send": the form keeps its own button. */}
      {!canSubmit && (
        <noscript>
          <button type="submit" className={`${barButtonClass} w-full px-6`}>
            {t(consultation ? "consultationSubmit" : "submit")}
          </button>
        </noscript>
      )}

      {/* Fixed, thumb-reachable summary + submit */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md rounded-t-3xl border-t border-line bg-surface/95 px-4 pt-3.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-14px_rgb(8_54_82/0.35)] backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1">
            <p className="text-xs text-muted-foreground">
              {t("estimate")}
              {rules.participants &&
                ` · ${t("estimateFor", { count: people })}`}
              {rentalDays !== null &&
                ` · ${t("estimateDays", { count: rentalDays })}`}
            </p>
            {/* Wraps when the struck price, the estimate and the approximate amount don't fit on one line. */}
            <p className="flex flex-wrap items-baseline gap-x-1.5 text-xl leading-tight font-bold whitespace-nowrap tabular-nums">
              {estimate === null ? (
                <span className="text-base leading-tight whitespace-normal">
                  {t("onRequest")}
                </span>
              ) : (
                <>
                  {saving > 0 && breakdown && (
                    <>
                      <span className="sr-only">{t("normalPrice")} </span>
                      <del
                        className="text-sm font-semibold text-muted-foreground"
                        data-testid="estimate-list"
                      >
                        {mad(breakdown.list)}
                      </del>
                    </>
                  )}
                  <span data-testid="estimate-final">{mad(estimate)}</span>
                  {currency !== "MAD" && (
                    <span
                      className="text-xs text-muted-foreground"
                      data-testid="estimate-approx"
                    >
                      <ApproxPrice minor={estimate} currency={currency} />
                    </span>
                  )}
                </>
              )}
            </p>
          </div>
          {/* Distinct keys: React must never turn the scroll button into the submit button
              in place, or the tap that scrolls could also submit. */}
          {canSubmit ? (
            <button
              key="submit"
              type="submit"
              disabled={pending}
              onClick={(e) => {
                const tap = tappedAt.current;
                if (tap !== null && e.timeStamp - tap < DOUBLE_TAP_MS)
                  e.preventDefault();
              }}
              className={`${barButtonClass} px-6`}
            >
              {pending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Send className="size-4" aria-hidden />
              )}
              {pending
                ? t("submitting")
                : t(consultation ? "consultationSubmit" : "submit")}
            </button>
          ) : hydrated ? (
            <button
              key="scroll"
              type="button"
              onClick={(e) => {
                tappedAt.current = e.timeStamp;
                document
                  .getElementById(FORM_START)
                  ?.scrollIntoView({ behavior: scrollBehavior() });
              }}
              className={`${barButtonClass} shrink! px-4 text-left text-sm leading-tight whitespace-normal!`}
            >
              {scrollLabel}
            </button>
          ) : (
            // Before JavaScript runs (or without it), a plain link does the same job.
            <a
              key="anchor"
              href={`#${FORM_START}`}
              className={`${barButtonClass} shrink! px-4 text-left text-sm leading-tight whitespace-normal!`}
            >
              {scrollLabel}
            </a>
          )}
        </div>
      </div>
    </form>
  );
}
