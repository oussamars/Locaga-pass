import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { localized, type Locale } from "@/i18n/locale";
import { relatedServices } from "@/lib/related";
import type { GuestService } from "@/server/guest";
import { Photo } from "./photo";
import { ServiceDiscountBadge, ServicePrice } from "./service-price";
import { SectionHeader } from "./ui";

/** "You may also like": up to 3 cards in a horizontal rail. Nothing when there is no suggestion. */
export async function RelatedServices({
  current,
  services,
  slug,
  title,
}: {
  current: Pick<GuestService, "id" | "category">;
  /** The property's published services (loadServices). */
  services: readonly GuestService[];
  slug: string;
  title?: string;
}) {
  const related = relatedServices(current, services);
  if (related.length === 0) return null;
  const [locale, t] = await Promise.all([getLocale() as Promise<Locale>, getTranslations("related")]);

  return (
    <section aria-labelledby="related" data-testid="related-services">
      <SectionHeader id="related" title={title ?? t("title")} />
      {/* relative: keeps the prices' sr-only text (position: absolute) inside the scroll area;
          otherwise it widens the whole page on phones. */}
      <ul className="rail relative -mx-4 flex scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
        {related.map((s) => (
          <li key={s.id} className="w-48 shrink-0" data-testid="related-service">
            <Link
              href={`/p/${slug}/services/${s.id}`}
              className="flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface transition-shadow hover:shadow-md"
            >
              <div className="relative">
                <Photo src={s.image} alt="" className="h-32" sizes="192px" />
                <ServiceDiscountBadge service={s} className="absolute top-2 left-2" />
              </div>
              <div className="flex flex-1 flex-col p-3.5">
                <h3 className="leading-snug font-bold">{localized(s.title, locale)}</h3>
                <p className="mt-auto pt-2 text-sm">
                  <ServicePrice service={s} />
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
