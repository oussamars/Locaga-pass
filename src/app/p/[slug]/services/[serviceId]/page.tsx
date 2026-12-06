import type { Metadata } from "next";
import { ArrowLeft, Check, Clock, MapPin, MessageCircle, Settings2, Snowflake, Users } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/guest/language-switcher";
import { Photo } from "@/components/guest/photo";
import { TrackEvent } from "@/components/guest/track-event";
import { Price, Reassurance } from "@/components/guest/ui";
import { localized, localizedList, type Locale } from "@/i18n/locale";
import { loadProperty, loadService, priceText, safeWhatsappLink, serviceFacts } from "../../data";

const FACT_ICONS = { duration: Clock, seats: Users, gearbox: Settings2, ac: Snowflake, pickup: MapPin } as const;

export async function generateMetadata({ params }: PageProps<"/p/[slug]/services/[serviceId]">): Promise<Metadata> {
  const { slug, serviceId } = await params;
  const property = await loadProperty(slug);
  const service = property ? await loadService(property.organizationId, serviceId) : null;
  const locale = (await getLocale()) as Locale;
  return { title: service ? `${localized(service.title, locale)} · LOCAGA` : "LOCAGA" };
}

export default async function ServiceDetailPage({ params }: PageProps<"/p/[slug]/services/[serviceId]">) {
  const { slug, serviceId } = await params;
  const property = await loadProperty(slug);
  if (!property) notFound();
  const service = await loadService(property.organizationId, serviceId);
  if (!service) notFound();

  const [locale, t, tc, tu, tcat] = await Promise.all([
    getLocale() as Promise<Locale>,
    getTranslations("service"),
    getTranslations("common"),
    getTranslations("units"),
    getTranslations("categories"),
  ]);
  const title = localized(service.title, locale);
  const inclusions = localizedList(service.inclusions, locale);
  const facts = serviceFacts(service, t);
  // M3 interim: the request goes through WhatsApp. M4 replaces this with the in-app request form.
  const requestHref = safeWhatsappLink(property.supportWhatsapp, t("whatsappMessage", { property: property.name, service: title }));

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-32 text-ink">
      <TrackEvent type="service_view" slug={slug} serviceId={service.id} />

      <header className="relative h-80 text-white">
        <Photo src={service.image} alt="" priority className="absolute inset-0" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(6 28 43 / 0.5) 0%, transparent 30%, transparent 45%, var(--hero-overlay) 85%)" }} />
        <div className="relative flex items-center justify-between px-4 pt-4">
          <Link href={`/p/${slug}/services?category=${service.category}`} aria-label={tc("back")} className="grid size-11 place-items-center rounded-full bg-black/35 backdrop-blur">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <LanguageSwitcher current={locale} label={tc("languageLabel")} />
        </div>
        <div className="absolute inset-x-0 bottom-0 px-5 pb-6">
          <p className="text-[0.7rem] font-bold tracking-[0.18em] uppercase opacity-90">
            {tcat(service.category)}
            {service.provider && ` · ${service.provider}`}
          </p>
          <h1 className="font-display mt-1 text-[2.4rem] leading-[1.05]">{title}</h1>
        </div>
      </header>

      <main className="space-y-7 px-4 pt-5">
        {facts.length > 0 && (
          <ul className="flex flex-wrap gap-2 text-sm">
            {facts.map((f) => {
              const Icon = FACT_ICONS[f.key as keyof typeof FACT_ICONS] ?? Check;
              return (
                <li key={f.key} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5">
                  <Icon className="size-4 text-accent-ink" aria-hidden /> {f.text}
                </li>
              );
            })}
          </ul>
        )}

        <section aria-labelledby="about">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="about" className="font-display text-2xl">{t("experience")}</h2>
            <p className="text-lg">
              <Price fromLabel={tc("from")} price={priceText(service)} unit={tu(service.priceUnit)} onRequestLabel={tc("onRequest")} />
            </p>
          </div>
          <p className="mt-2 leading-relaxed text-muted-foreground">{localized(service.description, locale)}</p>
          {inclusions.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-bold tracking-wide uppercase">{t("included")}</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {inclusions.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {item}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section aria-labelledby="request" className="rounded-[var(--radius-card)] bg-surface-2 p-5">
          <h2 id="request" className="font-display text-2xl">{t("requestTitle")}</h2>
          <p className="mt-2 text-sm">{t("requestIntro")}</p>
          <div className="mt-3">
            <Reassurance>{t("requestNote")}</Reassurance>
          </div>
        </section>

        <p className="pb-6 text-center text-xs text-muted-foreground">{tc("demoFooter")}</p>
      </main>

      {/* Thumb-reachable fixed CTA */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm">
            <Price fromLabel={tc("from")} price={priceText(service)} unit={tu(service.priceUnit)} onRequestLabel={tc("onRequest")} />
          </p>
          <a
            href={requestHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("requestWhatsapp")}
            className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-primary px-6 font-bold whitespace-nowrap text-on-primary hover:bg-primary-hover"
          >
            <MessageCircle className="size-4" aria-hidden /> {t("requestCta")}
          </a>
        </div>
      </div>
    </div>
  );
}
