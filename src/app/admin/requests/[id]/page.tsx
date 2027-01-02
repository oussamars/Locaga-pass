import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, Mail, MessageCircle, Phone, Stethoscope } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoteForm } from "@/components/admin/note-form";
import { RequestActions } from "@/components/admin/request-actions";
import { STATUS_LABEL, StatusBadge } from "@/components/admin/status-badge";
import { getDb } from "@/db/client";
import { isLocale } from "@/i18n/locale";
import { formatMad, formatPercent, marginAmount } from "@/lib/money";
import { allowedTransitions } from "@/lib/request-status";
import { whatsappLink } from "@/lib/whatsapp";
import { requireRole } from "@/server/auth";
import { getRequestForAdmin } from "@/server/requests";
import { isAppointmentSummary, preferredTimeLabel, transferDirectionLabel } from "@/lib/appointment";
import { categoryLabel } from "@/lib/categories";

export const metadata: Metadata = { title: "Request" };

const UNIT: Record<string, string> = { per_day: "per day", per_person: "per person", per_trip: "per trip", flat: "flat", on_request: "on request" };
const dateFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" });
const fmtDate = (iso: string) => dateFmt.format(new Date(`${iso}T12:00:00Z`));
/** Minor units → editable MAD string ("1140" or "1140.50"). */
const toInputAmount = (minor: number | null) => (minor === null ? "" : minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2));

export default async function RequestDetail({ params }: PageProps<"/admin/requests/[id]">) {
  const actor = await requireRole("admin");
  const { id } = await params;
  const data = await getRequestForAdmin(getDb(), actor.organizationId, id);
  if (!data) notFound();
  const { request: r, events } = data;

  // WhatsApp hand-off, written in the guest's language.
  const guestLocale = isLocale(r.locale) ? r.locale : "fr";
  const tw = await getTranslations({ locale: guestLocale, namespace: "staffTemplates" });
  const serviceName = data.serviceTitle[guestLocale] || data.serviceTitle.fr;
  const amount = r.finalAmountMinor ?? r.estimatedAmountMinor;
  // Margin copied at completion; older completed requests fall back to the service's current one (same rule as Analytics).
  const earningBps = r.marginBps ?? data.serviceMarginBps;
  const appointment = isAppointmentSummary(r.notes);
  // "new" → acknowledgement, "confirmed" → confirmation, etc. Appointments have their own
  // wording for these two: the practitioner, not LOCAGA, sets the final price.
  const templateKey = appointment && (r.status === "new" || r.status === "confirmed") ? (`${r.status}_appointment` as const) : r.status;
  const message = tw(templateKey, {
    name: r.guestName.split(" ")[0] ?? r.guestName,
    reference: r.reference,
    service: serviceName,
    date: new Intl.DateTimeFormat(guestLocale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${r.startDate}T12:00:00Z`)),
    price: amount === null ? tw("priceToConfirm") : formatMad(amount, { cents: false }),
  });
  let waHref: string | null = null;
  try {
    waHref = whatsappLink(r.guestPhone, message);
  } catch {
    waHref = null;
  }

  return (
    <div className="space-y-6">
      <Link href="/admin/requests" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> All requests
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-muted-foreground">{r.reference}</p>
          <h1 className="font-display text-4xl">{data.serviceTitle.en || data.serviceTitle.fr}</h1>
          <p className="text-sm text-muted-foreground">
            {categoryLabel(data.serviceCategory)} {data.serviceProvider && `· ${data.serviceProvider}`} · {data.propertyName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {appointment && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-3 py-1 text-xs font-semibold text-info" data-testid="appointment-chip">
              <Stethoscope className="size-3.5" aria-hidden /> Appointment request
            </span>
          )}
          <StatusBadge status={r.status} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {/* Request details */}
          <section className="admin-card p-6">
            <h2 className="mb-4 font-display text-xl">Request</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-muted-foreground">{r.endDate ? "Pick-up → return" : "Date"}</dt>
                <dd className="font-medium">
                  {fmtDate(r.startDate)}
                  {r.endDate && ` → ${fmtDate(r.endDate)}`}
                </dd>
              </div>
              {r.participants !== null && (
                <div>
                  <dt className="text-muted-foreground">People</dt>
                  <dd className="font-medium">{r.participants}</dd>
                </div>
              )}
              {r.preferredTime && (
                <div>
                  <dt className="text-muted-foreground">Preferred time</dt>
                  <dd className="font-medium" data-testid="request-preferred-time">{preferredTimeLabel(r.preferredTime)}</dd>
                </div>
              )}
              {r.transferDirection && (
                <div>
                  <dt className="text-muted-foreground">Direction</dt>
                  <dd className="font-medium" data-testid="request-direction">{transferDirectionLabel(r.transferDirection)}</dd>
                </div>
              )}
              {r.flightTime && (
                <div>
                  <dt className="text-muted-foreground">{r.transferDirection === "departure" ? "Take-off time" : "Landing time"}</dt>
                  <dd className="font-medium tabular-nums" data-testid="request-flight-time">{r.flightTime}</dd>
                </div>
              )}
              {r.transferDirection && (
                <div>
                  <dt className="text-muted-foreground">Flight number</dt>
                  <dd className="font-medium" data-testid="request-flight-number">{r.flightNumber ?? "Not given"}</dd>
                </div>
              )}
              <div className="rounded-xl bg-surface-2 p-4">
                <dt className="text-muted-foreground">Estimate (server-computed)</dt>
                <dd className="font-medium tabular-nums">
                  {r.estimatedAmountMinor === null ? "On request" : formatMad(r.estimatedAmountMinor)}
                  {r.discountBps > 0 && r.estimatedListAmountMinor !== null && (
                    <span className="block text-xs font-normal text-muted-foreground" data-testid="admin-discount">
                      incl. {formatPercent(r.discountBps)} LOCAGA discount (normal price {formatMad(r.estimatedListAmountMinor)})
                    </span>
                  )}
                  {data.servicePriceFromMinor !== null && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      catalogue: {formatMad(data.servicePriceFromMinor, { cents: false })} {UNIT[data.servicePriceUnit]}
                    </span>
                  )}
                </dd>
              </div>
              <div className="rounded-xl bg-success-soft p-4">
                <dt className="text-success">Final sale amount</dt>
                <dd className="text-lg font-semibold text-ink tabular-nums" data-testid="final-amount">
                  {r.finalAmountMinor === null ? "—" : formatMad(r.finalAmountMinor)}
                </dd>
                {r.finalAmountMinor !== null && (
                  <dd className="mt-1 text-xs text-ink/80" data-testid="request-earnings">
                    {earningBps === null ? (
                      <>
                        LOCAGA earnings unknown: <Link href={`/admin/services/${r.serviceId}`} className="font-medium underline">set the service margin</Link>
                      </>
                    ) : (
                      <>
                        LOCAGA earns <span className="font-semibold tabular-nums">{formatMad(marginAmount(r.finalAmountMinor, earningBps))}</span> ({formatPercent(earningBps)} margin)
                      </>
                    )}
                  </dd>
                )}
              </div>
              {r.notes && (
                <div className="col-span-2">
                  <dt className="text-muted-foreground">{appointment ? "For the receptionist" : "Guest message"}</dt>
                  <dd data-testid="request-notes" className="mt-1 rounded-lg bg-secondary/50 p-3 whitespace-pre-wrap">{r.notes}</dd>
                </div>
              )}
            </dl>
          </section>

          {/* Actions */}
          <section className="admin-card p-6">
            <h2 className="mb-4 font-display text-xl">Update status</h2>
            <RequestActions requestId={r.id} allowed={allowedTransitions(r.status)} suggestedAmount={toInputAmount(amount)} />
          </section>

          {/* History */}
          <section className="admin-card p-6">
            <h2 className="mb-4 font-display text-xl">History</h2>
            <ol className="relative space-y-4 text-sm before:absolute before:top-2 before:bottom-2 before:left-[4px] before:w-px before:bg-border">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="relative mt-1.5 size-[9px] shrink-0 rounded-full bg-primary ring-4 ring-card" aria-hidden />
                  <div>
                    <p>
                      <span className="font-medium">
                        {!e.fromStatus ? "Request received from guest" : e.fromStatus === e.toStatus ? "Internal note" : `${STATUS_LABEL[e.fromStatus]} → ${STATUS_LABEL[e.toStatus]}`}
                      </span>
                      <span className="text-muted-foreground"> · {timeFmt.format(e.createdAt)}</span>
                    </p>
                    {e.note && <p className="text-muted-foreground">“{e.note}”</p>}
                  </div>
                </li>
              ))}
            </ol>
            <NoteForm requestId={r.id} />
          </section>
        </div>

        {/* Guest */}
        <aside className="space-y-4">
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-rail to-rail-deep p-6 text-white shadow-[0_24px_50px_-28px_rgb(6_28_43/0.8)]">
            <div aria-hidden className="absolute -top-16 -right-16 size-44 rounded-full bg-[radial-gradient(circle,rgb(201_163_107/0.4),rgb(201_163_107/0)_68%)]" />
            <h2 className="relative mb-3 font-display text-xl">Guest</h2>
            <p className="relative text-lg font-medium">{r.guestName}</p>
            <p className="text-xs text-rail-ink">Prefers {guestLocale === "fr" ? "French" : "English"}</p>
            <ul className="relative mt-4 space-y-2 text-sm text-rail-ink">
              <li>
                <a href={`tel:${r.guestPhone}`} className="inline-flex items-center gap-2 hover:underline">
                  <Phone className="size-4" aria-hidden /> {r.guestPhone}
                </a>
              </li>
              {r.guestEmail && (
                <li>
                  <a href={`mailto:${r.guestEmail}`} className="inline-flex items-center gap-2 hover:underline">
                    <Mail className="size-4" aria-hidden /> {r.guestEmail}
                  </a>
                </li>
              )}
            </ul>
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener noreferrer" className="relative mt-5 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-whatsapp px-4 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgb(31_122_77/0.9)] hover:brightness-110">
                <MessageCircle className="size-4" aria-hidden /> Message on WhatsApp
              </a>
            )}
            <p className="mt-2 text-xs text-rail-ink">Opens WhatsApp with a ready-to-send message in the guest&apos;s language.</p>
          </section>
          <Link
            href={`/p/${data.propertySlug}/requests/${r.reference}`}
            target="_blank"
            className="admin-card flex items-center justify-center gap-2 p-3 text-sm font-medium text-primary hover:border-primary/30"
          >
            <ExternalLink className="size-4" aria-hidden /> Guest&apos;s status page
          </Link>
        </aside>
      </div>
    </div>
  );
}
