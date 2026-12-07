import type { Metadata } from "next";
import { ChevronRight, ClipboardList, Smartphone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { BottomNav } from "@/components/guest/bottom-nav";
import { FindRequestForm } from "@/components/guest/find-request-form";
import { PageHeader } from "@/components/guest/page-header";
import { Photo } from "@/components/guest/photo";
import { RequestStatusChip } from "@/components/guest/request-status-chip";
import { getDb } from "@/db/client";
import { localized, type Locale } from "@/i18n/locale";
import { readMyRequests } from "@/server/my-requests";
import { listPublicRequests } from "@/server/requests";
import { loadProperty, safeWhatsappLink } from "../data";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * "My requests": every request sent (or looked up) from this phone for this apartment,
 * newest first, with its live status. No account: the list comes from a cookie of
 * references, read through the same no-personal-data query as the status page.
 */
export default async function MyRequestsPage({ params }: PageProps<"/p/[slug]/requests">) {
  const { slug } = await params;
  const property = await loadProperty(slug);
  if (!property) notFound();

  const [refs, locale, t, tc, ts, tn, format] = await Promise.all([
    readMyRequests(),
    getLocale() as Promise<Locale>,
    getTranslations("myRequests"),
    getTranslations("common"),
    getTranslations("requestStatus"),
    getTranslations("help"),
    getFormatter(),
  ]);
  const requests = await listPublicRequests(getDb(), property.id, refs);
  const helpHref = safeWhatsappLink(property.supportWhatsapp, tn("whatsappMessage", { property: property.name }));
  const formatDate = (iso: string) => format.dateTime(new Date(`${iso}T12:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-24 text-ink">
      <PageHeader backHref={`/p/${slug}`} backLabel={tc("back")} title={t("title")} subtitle={property.name} locale={locale} languageLabel={tc("languageLabel")} />

      <main className="space-y-5 px-4 pt-4">
        {requests.length === 0 ? (
          <section className="rounded-[var(--radius-card)] bg-surface-2 p-6 text-center">
            <ClipboardList className="mx-auto size-10 text-primary" aria-hidden />
            <h2 className="mt-3 font-bold">{t("emptyTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("emptyBody")}</p>
            <Link href={`/p/${slug}/services`} className="mt-4 inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-bold text-on-primary hover:bg-primary-hover">
              {t("emptyCta")}
            </Link>
          </section>
        ) : (
          <section aria-labelledby="my-requests-list">
            <h2 id="my-requests-list" className="sr-only">{t("title")}</h2>
            <ul className="space-y-3" data-testid="my-requests">
              {requests.map((r) => (
                <li key={r.reference}>
                  <Link href={`/p/${slug}/requests/${r.reference}`} className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3 hover:border-primary/30">
                    <Photo src={r.serviceImage} alt="" className="size-16 shrink-0 rounded-2xl" sizes="64px" />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-bold">{localized(r.serviceTitle, locale)}</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDate(r.startDate)}
                        {r.endDate && ` → ${formatDate(r.endDate)}`} · <span className="font-mono">{r.reference}</span>
                      </p>
                      <p className="mt-1.5">
                        <RequestStatusChip status={r.status} label={ts(`status_${r.status}`)} />
                      </p>
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
          <Smartphone className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {t("privacyNote")}
        </p>

        <FindRequestForm slug={slug} />

        <p className="pb-6 text-center text-xs text-muted-foreground">{tc("demoFooter")}</p>
      </main>

      <BottomNav slug={slug} active="requests" whatsappHref={helpHref} />
    </div>
  );
}
