import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { BottomNav } from "@/components/guest/bottom-nav";
import { PageHeader } from "@/components/guest/page-header";
import { Photo } from "@/components/guest/photo";
import { TrackEvent } from "@/components/guest/track-event";
import { ServiceDiscountBadge, ServicePrice } from "@/components/guest/service-price";
import { localized, type Locale } from "@/i18n/locale";
import { loadProperty, loadServices, safeWhatsappLink } from "../data";

// Car rental first: it is LOCAGA's main service (chips and the "All" list follow this order).
const CATEGORIES = ["car_rental", "activity", "transfer", "home_service"] as const;
type Category = (typeof CATEGORIES)[number];

function parseCategory(value: string | string[] | undefined): Category | null {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value) ? (value as Category) : null;
}

export default async function ServicesPage({ params, searchParams }: PageProps<"/p/[slug]/services">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const property = await loadProperty(slug);
  if (!property) notFound();

  const category = parseCategory(query.category);
  const [all, locale, t, tcat, tc, th] = await Promise.all([
    loadServices(property.organizationId),
    getLocale() as Promise<Locale>,
    getTranslations("services"),
    getTranslations("categories"),
    getTranslations("common"),
    getTranslations("help"),
  ]);
  const visible = category
    ? all.filter((s) => s.category === category)
    : all.toSorted((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
  const available = CATEGORIES.filter((c) => all.some((s) => s.category === c));
  const base = `/p/${slug}`;
  const helpHref = safeWhatsappLink(property.supportWhatsapp, th("whatsappMessage", { property: property.name }));

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-24 text-ink">
      <TrackEvent type="page_view" slug={slug} />
      <PageHeader backHref={base} backLabel={tc("back")} title={t("title")} subtitle={t("subtitle")} locale={locale} languageLabel={tc("languageLabel")} />

      <nav aria-label={t("categoryFilter")} className="sticky top-0 z-10 border-b border-line bg-bg/95 backdrop-blur">
        <ul className="rail flex gap-2 overflow-x-auto px-4 py-3">
          {[null, ...available].map((c) => {
            const active = c === category;
            return (
              <li key={c ?? "all"} className="shrink-0">
                <Link
                  href={c ? `${base}/services?category=${c}` : `${base}/services`}
                  aria-current={active ? "page" : undefined}
                  scroll={false}
                  className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ${active ? "bg-primary text-on-primary" : "bg-surface-2 text-ink"}`}
                >
                  {tcat(c ?? "all")}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <main className="px-4 pt-4">
        {visible.length === 0 ? (
          <p className="rounded-[var(--radius-card)] bg-surface-2 p-6 text-center text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="space-y-3">
            {visible.map((s) => (
              <li key={s.id}>
                <Link href={`${base}/services/${s.id}`} className="flex overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface hover:border-primary/30">
                  <Photo src={s.image} alt="" className="w-28 shrink-0 self-stretch" sizes="112px" />
                  <div className="flex min-w-0 flex-1 items-center gap-2 p-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.65rem] font-bold tracking-[0.14em] text-accent-ink uppercase">{tcat(s.category)}</p>
                      <h2 className="mt-0.5 leading-snug font-bold">{localized(s.title, locale)}</h2>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{localized(s.summary, locale)}</p>
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <ServicePrice service={s} />
                        <ServiceDiscountBadge service={s} />
                      </p>
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="pt-6 pb-6 text-center text-xs text-muted-foreground">{tc("demoFooter")}</p>
      </main>

      <BottomNav slug={slug} active="services" whatsappHref={helpHref} />
    </div>
  );
}
