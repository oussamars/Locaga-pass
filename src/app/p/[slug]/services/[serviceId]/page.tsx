import type { Metadata } from "next";
import {
  ArrowLeft,
  Check,
  Clock,
  MapPin,
  Settings2,
  ShieldCheck,
  Snowflake,
  Stethoscope,
  Tag,
  Users,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { HeaderSwitches } from "@/components/guest/header-switches";
import { Photo } from "@/components/guest/photo";
import { TrackEvent } from "@/components/guest/track-event";
import { RelatedServices } from "@/components/guest/related-services";
import { RequestForm } from "@/components/guest/request-form";
import {
  ServiceDiscountBadge,
  ServicePrice,
} from "@/components/guest/service-price";
import { getCurrency } from "@/i18n/currency-server";
import { localized, localizedList, type Locale } from "@/i18n/locale";
import { isConsultation } from "@/lib/categories";
import { todayIn } from "@/lib/request-input";
import {
  guestPriceMinor,
  listPriceText,
  loadProperty,
  loadService,
  loadServices,
  percentNumber,
  serviceFacts,
} from "../../data";

const FACT_ICONS = {
  duration: Clock,
  seats: Users,
  gearbox: Settings2,
  ac: Snowflake,
  pickup: MapPin,
} as const;

export async function generateMetadata({
  params,
}: PageProps<"/p/[slug]/services/[serviceId]">): Promise<Metadata> {
  const { slug, serviceId } = await params;
  const property = await loadProperty(slug);
  const service = property
    ? await loadService(property.organizationId, serviceId)
    : null;
  const locale = (await getLocale()) as Locale;
  return {
    title: service ? `${localized(service.title, locale)} · LOCAGA` : "LOCAGA",
  };
}

export default async function ServiceDetailPage({
  params,
}: PageProps<"/p/[slug]/services/[serviceId]">) {
  const { slug, serviceId } = await params;
  const property = await loadProperty(slug);
  if (!property) notFound();
  const service = await loadService(property.organizationId, serviceId);
  if (!service) notFound();

  const [locale, currency, t, tc, tcat, tr, tcur] = await Promise.all([
    getLocale() as Promise<Locale>,
    getCurrency(),
    getTranslations("service"),
    getTranslations("common"),
    getTranslations("categories"),
    getTranslations("request"),
    getTranslations("currency"),
  ]);
  const title = localized(service.title, locale);
  const inclusions = localizedList(service.inclusions, locale);
  const facts = serviceFacts(service, t);
  const consultation = isConsultation(service.attributes);

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-32 text-ink">
      <TrackEvent type="service_view" slug={slug} serviceId={service.id} />

      <header className="relative h-80 text-white">
        <Photo
          src={service.image}
          alt=""
          priority
          className="absolute inset-0"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgb(6 28 43 / 0.5) 0%, transparent 30%, transparent 45%, var(--hero-overlay) 85%)",
          }}
        />
        <div className="relative flex items-center justify-between gap-3 px-4 pt-4">
          <Link
            href={`/p/${slug}/services?category=${service.category}`}
            aria-label={tc("back")}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-black/35 backdrop-blur"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <HeaderSwitches />
        </div>
        <div className="absolute inset-x-0 bottom-0 px-5 pb-6">
          <p className="text-[0.7rem] font-bold tracking-[0.18em] uppercase opacity-90">
            {tcat(service.category)}
            {service.provider && ` · ${service.provider}`}
          </p>
          <h1 className="font-display mt-1 text-[2.4rem] leading-[1.05]">
            {title}
          </h1>
          <ServiceDiscountBadge service={service} className="mt-3 px-3 py-1" />
        </div>
      </header>

      <main className="space-y-7 px-4 pt-5">
        {/* "En détail" card: price header, facts, description and inclusions in one box. */}
        <section
          aria-labelledby="about"
          className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[0_18px_40px_-24px_rgb(13_34_49/0.35)]"
        >
          <div className="border-b border-line bg-gradient-to-br from-surface-2 to-surface px-5 pt-5 pb-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2
                id="about"
                className="flex items-center gap-2.5 font-display text-2xl whitespace-nowrap"
              >
                <span className="h-px w-5 bg-gold" aria-hidden />
                {t("experience")}
              </h2>
              <p className="text-lg">
                <ServicePrice service={service} />
              </p>
            </div>
            {currency !== "MAD" && guestPriceMinor(service) !== null && (
              <p
                className="mt-1 text-right text-xs text-muted-foreground"
                data-testid="currency-note"
              >
                {tcur("note")}
              </p>
            )}
            {listPriceText(service) && (
              <p className="mt-2.5 flex justify-end">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-sunset/10 px-3 py-1 text-sm font-semibold text-accent-ink"
                  data-testid="discount-note"
                >
                  <Tag className="size-3.5 shrink-0 text-sunset" aria-hidden />
                  {tc("discountApplied", {
                    percent: percentNumber(service.discountBps, locale),
                  })}
                </span>
              </p>
            )}
          </div>

          <div className="space-y-5 p-5">
            {consultation && (
              <div
                className="rounded-2xl bg-info-soft p-4 text-sm"
                data-testid="consultation-notice"
              >
                <h3 className="flex items-center gap-2 font-bold text-info">
                  <Stethoscope className="size-4 shrink-0" aria-hidden />
                  {t("consultationTitle")}
                </h3>
                <p className="mt-1.5 leading-relaxed text-ink">
                  {t("consultationBody")}
                </p>
                {service.category === "health" && (
                  <p className="mt-2 leading-relaxed font-semibold text-ink">
                    {t("emergency")}{" "}
                    {property.guide.contacts.length > 0 && (
                      <Link
                        href={`/p/${slug}/guide`}
                        className="text-info underline underline-offset-4"
                      >
                        {t("emergencyLink")}
                      </Link>
                    )}
                  </p>
                )}
              </div>
            )}
            {facts.length > 0 && (
              <ul className="flex flex-wrap gap-2 text-sm">
                {facts.map((f) => {
                  const Icon =
                    FACT_ICONS[f.key as keyof typeof FACT_ICONS] ?? Check;
                  return (
                    <li
                      key={f.key}
                      className="flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 font-medium"
                    >
                      <Icon className="size-4 text-accent-ink" aria-hidden />{" "}
                      {f.text}
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="text-[0.95rem] leading-relaxed text-ink/80">
              {localized(service.description, locale)}
            </p>

            {inclusions.length > 0 && (
              <div className="rounded-2xl bg-surface-2/70 p-4">
                <h3 className="text-xs font-bold tracking-[0.14em] text-accent-ink uppercase">
                  {t("included")}
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {inclusions.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <span
                        className="grid size-5 shrink-0 place-items-center rounded-full bg-success text-white"
                        aria-hidden
                      >
                        <Check className="size-3" strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section
          aria-labelledby="request"
          className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[0_18px_40px_-24px_rgb(13_34_49/0.45)]"
        >
          {/* Navy header (same family as the admin sidebar) with the reassurance chip. */}
          <div className="relative overflow-hidden bg-gradient-to-br from-primary to-deep px-5 pt-5 pb-6 text-white">
            <div
              aria-hidden
              className="absolute -top-16 -right-14 size-44 rounded-full bg-[radial-gradient(circle,rgb(201_163_107/0.45),rgb(201_163_107/0)_68%)]"
            />
            <h2
              id="request"
              className="relative font-display text-[1.75rem] leading-tight"
            >
              {tr(consultation ? "consultationTitle" : "title")}
            </h2>
            <p className="relative mt-1.5 text-sm text-rail-ink">
              {tr(consultation ? "consultationIntro" : "intro")}
            </p>
            <p className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
              <ShieldCheck className="size-3.5 text-gold-2" aria-hidden />{" "}
              {tc("noCommitment")}
            </p>
          </div>
          <div className="p-4">
            <RequestForm
              slug={slug}
              serviceId={service.id}
              category={service.category}
              consultation={consultation}
              priceFromMinor={service.priceFromMinor}
              priceUnit={service.priceUnit}
              discountBps={service.discountBps}
              today={todayIn()}
              currency={currency}
            />
          </div>
        </section>

        <RelatedServices
          current={service}
          services={await loadServices(property.organizationId)}
          slug={slug}
        />

        <p className="pb-6 text-center text-xs text-muted-foreground">
          {tc("demoFooter")}
        </p>
      </main>
    </div>
  );
}
