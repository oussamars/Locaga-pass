import { ExternalLink, MapPin, Pill, ShoppingCart, UtensilsCrossed, Waves, type LucideIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { BottomNav } from "@/components/guest/bottom-nav";
import { PageHeader } from "@/components/guest/page-header";
import { Photo } from "@/components/guest/photo";
import { TrackEvent } from "@/components/guest/track-event";
import { getDb } from "@/db/client";
import { localized, type Locale } from "@/i18n/locale";
import { LOCAL_PLACE_CATEGORIES, type LocalPlaceCategory } from "@/lib/local-places";
import { listPublishedLocalPlaces } from "@/server/local-places";
import { loadProperty, safeWhatsappLink } from "../data";

const ICON: Record<LocalPlaceCategory, LucideIcon> = { restaurant: UtensilsCrossed, beach: Waves, pharmacy: Pill, supermarket: ShoppingCart };

export default async function LocalGuidePage({ params }: PageProps<"/p/[slug]/local">) {
  const { slug } = await params;
  const property = await loadProperty(slug);
  if (!property) notFound();

  const [places, locale, t, tc, tn] = await Promise.all([
    listPublishedLocalPlaces(getDb(), property.organizationId),
    getLocale() as Promise<Locale>,
    getTranslations("localGuide"),
    getTranslations("common"),
    getTranslations("help"),
  ]);
  const helpHref = safeWhatsappLink(property.supportWhatsapp, tn("whatsappMessage", { property: property.name }));

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-24 text-ink">
      <TrackEvent type="page_view" slug={slug} />
      <PageHeader backHref={`/p/${slug}/guide`} backLabel={tc("back")} title={t("title")} subtitle={t("subtitle")} />

      <main className="space-y-8 px-4 pt-6">
        {places.length === 0 && (
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-center">
            <MapPin className="mx-auto size-8 text-primary" aria-hidden />
            <h2 className="mt-3 text-lg font-bold">{t("emptyTitle")}</h2>
            <p className="mt-1 text-muted-foreground">{t("emptyBody")}</p>
          </div>
        )}

        {LOCAL_PLACE_CATEGORIES.map((category) => {
          const items = places.filter((p) => p.category === category);
          if (items.length === 0) return null;
          const Icon = ICON[category];
          return (
            <section key={category} aria-labelledby={`local-${category}`}>
              <h2 id={`local-${category}`} className="flex items-center gap-2.5 text-lg font-bold">
                <span className="grid size-9 place-items-center rounded-xl bg-surface-2 text-primary">
                  <Icon className="size-4" aria-hidden />
                </span>
                {t(`category_${category}`)}
              </h2>
              <ul className="mt-3 space-y-3">
                {items.map((place) => (
                  <li key={place.id} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
                    {place.image && <Photo src={place.image} alt="" className="aspect-[16/10]" />}
                    <div className="p-5">
                      <h3 className="font-bold break-words">{place.name}</h3>
                      {place.area && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                          <MapPin className="size-3.5 shrink-0" aria-hidden /> {place.area}
                        </p>
                      )}
                      <p className="mt-2 leading-relaxed break-words">{localized(place.description, locale)}</p>
                      <a
                        href={place.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary px-4 font-bold text-primary hover:bg-surface-2"
                      >
                        <span>
                          {t("openInMaps")}
                          <span className="sr-only">{t("openInMapsContext", { place: place.name })}</span>
                        </span>
                        <ExternalLink className="size-4 shrink-0" aria-hidden />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <p className="pb-6 text-center text-xs text-muted-foreground">{tc("demoFooter")}</p>
      </main>

      <BottomNav slug={slug} active="guide" whatsappHref={helpHref} />
    </div>
  );
}
