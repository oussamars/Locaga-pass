import { getLocale, getTranslations } from "next-intl/server";
import { listPriceText, percentNumber, priceText } from "@/app/p/[slug]/data";
import type { GuestService } from "@/server/guest";
import { DiscountBadge, Price } from "./ui";

type Priced = Pick<GuestService, "priceFromMinor" | "priceUnit" | "discountBps">;

/** Catalogue price for guests: "dès ~~380 MAD~~ 342 MAD / pers." when discounted. */
export async function ServicePrice({ service }: { service: Priced }) {
  const [tc, tu] = await Promise.all([getTranslations("common"), getTranslations("units")]);
  return (
    <Price
      fromLabel={tc("from")}
      price={priceText(service)}
      listPrice={listPriceText(service)}
      unit={tu(service.priceUnit)}
      onRequestLabel={tc("onRequest")}
      listLabel={tc("priceNormal")}
      discountedLabel={tc("priceWithLocaga")}
    />
  );
}

/** "−10 % avec LOCAGA" — nothing when the service has no discount (or no price). */
export async function ServiceDiscountBadge({ service, className }: { service: Priced; className?: string }) {
  if (!listPriceText(service)) return null;
  const [tc, locale] = await Promise.all([getTranslations("common"), getLocale()]);
  return <DiscountBadge label={tc("discountBadge", { percent: percentNumber(service.discountBps, locale) })} className={className} />;
}
