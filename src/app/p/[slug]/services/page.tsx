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
import { HEALTHCARE, SERVICE_CATEGORIES, isHealthcare, matchesFilter, mixedOrder, parseCategoryFilter, type CategoryFilter } from "@/lib/categories";
import { loadProperty, loadServices, safeWhatsappLink } from "../data";

/** One filter chip (a link, so filters work without JavaScript and can be shared). */
function Chip({ href, current, highlighted = false, label, tone }: { href: string; current: boolean; highlighted?: boolean; label: string; tone: "main" | "sub" }) {
  const on = tone === "main" ? "bg-primary text-on-primary" : "border border-primary bg-surface text-primary";
  const off = tone === "main" ? "bg-surface-2 text-ink" : "border border-line bg-surface text-muted-foreground";
  return (
    <li className="shrink-0">
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        scroll={false}
        className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ${current || highlighted ? on : off}`}
      >
        {label}
      </Link>
    </li>
  );
}

export default async function ServicesPage({ params, searchParams }: PageProps<"/p/[slug]/services">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const property = await loadProperty(slug);
  if (!property) notFound();

  const filter = parseCategoryFilter(query.category);
  const [all, locale, t, tcat, tc, th] = await Promise.all([
    loadServices(property.organizationId),
    getLocale() as Promise<Locale>,
    getTranslations("services"),
    getTranslations("categories"),
    getTranslations("common"),
    getTranslations("help"),
  ]);
  // One filter open: by category. Everything ("Tout"): cars first, then a mix of the rest.
  const sorted = all
    .filter((s) => matchesFilter(s.category, filter))
    .toSorted((a, b) => SERVICE_CATEGORIES.indexOf(a.category) - SERVICE_CATEGORIES.indexOf(b.category));
  const visible = filter === null ? mixedOrder(sorted) : sorted;
  const available = SERVICE_CATEGORIES.filter((c) => all.some((s) => s.category === c));
  // Healthcare is one chip in the first row; its categories appear in a second row once open.
  const healthcare = available.filter(isHealthcare);
  const mainChips: CategoryFilter[] = [
    ...available.filter((c) => !isHealthcare(c) && c !== "beauty"),
    ...(healthcare.length > 0 ? [HEALTHCARE] : []),
    ...available.filter((c) => c === "beauty"),
  ];
  const inHealthcare = filter !== null && (filter === HEALTHCARE || isHealthcare(filter));
  const [title, subtitle] = inHealthcare
    ? [tcat(HEALTHCARE), t("healthcareSubtitle")]
    : filter === "beauty"
      ? [tcat("beauty"), t("beautySubtitle")]
      : [t("title"), t("subtitle")];
  const filterHref = (c: CategoryFilter) => `/p/${slug}/services?category=${c}`;
  const base = `/p/${slug}`;
  const helpHref = safeWhatsappLink(property.supportWhatsapp, th("whatsappMessage", { property: property.name }));

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-24 text-ink">
      <TrackEvent type="page_view" slug={slug} />
      <PageHeader backHref={base} backLabel={tc("back")} title={title} subtitle={subtitle} locale={locale} languageLabel={tc("languageLabel")} />

      <nav aria-label={t("categoryFilter")} className="sticky top-0 z-10 border-b border-line bg-bg/95 backdrop-blur">
        <ul className="rail flex scroll-px-4 gap-2 overflow-x-auto px-4 py-3">
          <Chip href={`${base}/services`} current={filter === null} label={tcat("all")} tone="main" />
          {mainChips.map((c) => (
            <Chip key={c} href={filterHref(c)} current={filter === c} highlighted={c === HEALTHCARE && inHealthcare} label={tcat(c)} tone="main" />
          ))}
        </ul>
        {inHealthcare && (
          <ul aria-label={t("healthcareFilter")} className="rail flex scroll-px-4 gap-2 overflow-x-auto px-4 pb-3" data-testid="healthcare-filter">
            <Chip href={filterHref(HEALTHCARE)} current={filter === HEALTHCARE} label={t("healthcareAll")} tone="sub" />
            {healthcare.map((c) => (
              <Chip key={c} href={filterHref(c)} current={filter === c} label={tcat(c)} tone="sub" />
            ))}
          </ul>
        )}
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
