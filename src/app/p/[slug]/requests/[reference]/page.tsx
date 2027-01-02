import type { Metadata } from "next";
import { CalendarDays, Check, CircleCheckBig, Clock, MessageCircle, Plane, Users, X } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ApproxPrice } from "@/components/guest/approx-price";
import { BottomNav } from "@/components/guest/bottom-nav";
import { PageHeader } from "@/components/guest/page-header";
import { Photo } from "@/components/guest/photo";
import { RelatedServices } from "@/components/guest/related-services";
import { getDb } from "@/db/client";
import { getCurrency } from "@/i18n/currency-server";
import { localized, type Locale } from "@/i18n/locale";
import type { PreferredTime } from "@/lib/appointment";
import { formatMad } from "@/lib/money";
import { getPublicRequest } from "@/server/requests";
import { loadProperty, loadServices, percentNumber, safeWhatsappLink } from "../../data";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const STEPS = ["new", "confirmed", "completed"] as const;

/**
 * Guest-facing request status. Reachable by property link + reference only, and shows
 * no personal data (no name, phone or email), so a guessed reference reveals nothing private.
 */
export default async function RequestStatusPage({ params, searchParams }: PageProps<"/p/[slug]/requests/[reference]">) {
  const [{ slug, reference }, query] = await Promise.all([params, searchParams]);
  const property = await loadProperty(slug);
  if (!property) notFound();
  const request = await getPublicRequest(getDb(), property.id, reference);
  if (!request) notFound();

  const [locale, currency, t, tc, tn, format, tr] = await Promise.all([
    getLocale() as Promise<Locale>,
    getCurrency(),
    getTranslations("requestStatus"),
    getTranslations("common"),
    getTranslations("help"),
    getFormatter(),
    getTranslations("request"),
  ]);
  const justSent = query.sent === "1";
  const title = localized(request.serviceTitle, locale);
  const closed = request.status === "rejected" || request.status === "cancelled";
  // Medical appointments: the practitioner confirms availability and price, not LOCAGA.
  const appt = request.isAppointment;
  const explain = appt && (request.status === "new" || request.status === "confirmed") ? t(`explain_${request.status}_appointment`) : t(`explain_${request.status}`);
  const reached = (step: (typeof STEPS)[number]) => request.events.find((e) => e.toStatus === step)?.createdAt;
  const formatDate = (iso: string) => format.dateTime(new Date(`${iso}T12:00:00Z`), { day: "numeric", month: "long", timeZone: "UTC" });
  const followUpHref = safeWhatsappLink(property.supportWhatsapp, t("followUpMessage", { reference: request.reference, service: title }));
  const helpHref = safeWhatsappLink(property.supportWhatsapp, tn("whatsappMessage", { property: property.name }));

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-24 text-ink">
      <PageHeader
        backHref={`/p/${slug}`}
        backLabel={tc("back")}
        title={justSent ? t("sentTitle") : t("title")}
        subtitle={property.name}
      />

      <main className="space-y-5 px-4 pt-4">
        {/* Reference + current status */}
        <section aria-labelledby="ref" className="rounded-[var(--radius-card)] border border-line bg-surface p-5 text-center">
          {justSent && <CircleCheckBig className="mx-auto mb-2 size-10 text-whatsapp" aria-hidden />}
          <p id="ref" className="text-xs font-bold tracking-[0.18em] text-muted-foreground uppercase">{t("reference")}</p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-wider" data-testid="request-reference">{request.reference}</p>
          <p className="mt-3 inline-flex items-center rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold" data-testid="request-status">
            {t(`status_${request.status}`)}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">{explain}</p>
          {justSent && <p className="mt-3 text-xs text-muted-foreground">{t("keepReference")}</p>}
        </section>

        {/* Timeline */}
        {!closed ? (
          <ol className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            {STEPS.map((step, i) => {
              const at = reached(step);
              return (
                <li key={step} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < STEPS.length - 1 && <span className={`absolute top-8 left-4 h-[calc(100%-2rem)] w-0.5 ${at ? "bg-primary" : "bg-line"}`} aria-hidden />}
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${at ? "bg-primary text-on-primary" : "border-2 border-line bg-surface text-muted-foreground"}`}>
                    {at ? <Check className="size-4" aria-hidden /> : <Clock className="size-4" aria-hidden />}
                  </span>
                  <div className="pt-1">
                    <p className={`font-semibold ${at ? "" : "text-muted-foreground"}`}>{t(appt && step === "confirmed" ? "step_confirmed_appointment" : `step_${step}`)}</p>
                    {at && <p className="text-xs text-muted-foreground">{format.dateTime(at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="flex items-center gap-2 rounded-[var(--radius-card)] bg-surface-2 p-4 text-sm">
            <X className="size-4 shrink-0 text-destructive" aria-hidden /> {t(`explain_${request.status}`)}
          </p>
        )}

        {/* Details */}
        <section aria-labelledby="details" className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <div className="flex items-center gap-3 p-4">
            <Photo src={request.serviceImage} alt="" className="size-14 shrink-0 rounded-2xl" sizes="56px" />
            <div>
              <h2 id="details" className="font-bold">{title}</h2>
              <p className="text-xs text-muted-foreground">{t("details")}</p>
            </div>
          </div>
          <dl className="divide-y divide-line border-t border-line text-sm">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="flex items-center gap-2 text-muted-foreground"><CalendarDays className="size-4" aria-hidden /> {t("dates")}</dt>
              <dd className="font-semibold">
                {formatDate(request.startDate)}
                {request.endDate && ` → ${formatDate(request.endDate)}`}
              </dd>
            </div>
            {request.preferredTime && (
              <div className="flex items-center justify-between gap-3 px-4 py-3" data-testid="status-time">
                <dt className="flex items-center gap-2 text-muted-foreground"><Clock className="size-4" aria-hidden /> {tr("preferredMoment")}</dt>
                <dd className="font-semibold">{tr(`time_${request.preferredTime as PreferredTime}`)}</dd>
              </div>
            )}
            {request.transferDirection && (
              <div className="flex items-center justify-between gap-3 px-4 py-3" data-testid="status-flight">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Plane className="size-4" aria-hidden /> {tr(request.transferDirection === "arrival" ? "landingTime" : "takeoffTime")}
                </dt>
                <dd className="text-right font-semibold">
                  {request.flightTime}
                  {request.flightNumber && ` · ${request.flightNumber}`}
                </dd>
              </div>
            )}
            {request.participants !== null && (
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="flex items-center gap-2 text-muted-foreground"><Users className="size-4" aria-hidden /> {t("people")}</dt>
                <dd className="font-semibold">{request.participants}</dd>
              </div>
            )}
            {/* One amount at a time: the estimate while the request is open, the amount
                actually paid once it is completed, nothing if it was rejected or cancelled. */}
            {request.status === "completed" && request.paidAmountMinor !== null ? (
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="text-muted-foreground">{t("amountPaid")}</dt>
                <dd className="font-semibold tabular-nums" data-testid="paid-amount">
                  {formatMad(request.paidAmountMinor, { cents: request.paidAmountMinor % 100 !== 0 })}
                </dd>
              </div>
            ) : !closed && request.status !== "completed" && request.estimatedAmountMinor !== null ? (
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="text-muted-foreground">
                  {t("estimate")}
                  <span className="block text-xs">{t(appt ? "estimateHint_appointment" : "estimateHint")}</span>
                </dt>
                <dd className="text-right font-semibold tabular-nums">
                  {request.estimatedListAmountMinor !== null && request.discountBps > 0 && (
                    <>
                      <span className="sr-only">{tc("priceNormal")} </span>
                      <del className="mr-1.5 text-sm text-muted-foreground" data-testid="estimate-list">{formatMad(request.estimatedListAmountMinor, { cents: request.estimatedListAmountMinor % 100 !== 0 })}</del>
                    </>
                  )}
                  <span data-testid="estimate-amount">{formatMad(request.estimatedAmountMinor, { cents: request.estimatedAmountMinor % 100 !== 0 })}</span>{" "}
                  <ApproxPrice minor={request.estimatedAmountMinor} currency={currency} className="text-xs text-muted-foreground" />
                  {request.discountBps > 0 && (
                    <span className="block text-xs font-semibold text-accent-ink" data-testid="request-discount">
                      {tc("discountBadge", { percent: percentNumber(request.discountBps, locale) })}
                    </span>
                  )}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>

        {request.status === "new" && <p className="text-sm text-muted-foreground">{t(appt ? "notConfirmed_appointment" : "notConfirmed")}</p>}

        <a href={followUpHref} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-whatsapp px-5 font-bold text-white">
          <MessageCircle className="size-5" aria-hidden /> {t("followUp")}
        </a>
        <Link href={`/p/${slug}/requests`} className="flex min-h-12 items-center justify-center rounded-full border border-line font-semibold">
          {t("allMyRequests")}
        </Link>
        <Link href={`/p/${slug}/services`} className="flex min-h-12 items-center justify-center rounded-full border border-line font-semibold">
          {t("moreServices")}
        </Link>
        {/* Not after a refused or cancelled medical appointment: suggestions would be out of place. */}
        {!(closed && appt) && (
          <RelatedServices current={{ id: request.serviceId, category: request.serviceCategory }} services={await loadServices(property.organizationId)} slug={slug} />
        )}
        <p className="pb-6 text-center text-xs text-muted-foreground">{tc("demoFooter")}</p>
      </main>

      <BottomNav slug={slug} active="requests" whatsappHref={helpHref} />
    </div>
  );
}
