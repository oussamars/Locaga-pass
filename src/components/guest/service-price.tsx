import { getLocale, getTranslations } from "next-intl/server";
import { getCurrency } from "@/i18n/currency-server";
import { guestPriceMinor, listPriceText, percentNumber, priceText } from "@/app/p/[slug]/data";
import type { GuestService } from "@/server/guest";
import { ApproxPrice } from "./approx-price";
import { DiscountBadge, Price } from "./ui";

type Priced = Pick<GuestService, "priceFromMinor" | "priceUnit" | "discountBps">;

/** Catalogue price for guests: "dès ~~380 MAD~~ 342 MAD / pers." when discounted, then "≈ 31 €" if the guest chose euros or dollars. */
export async function ServicePrice({ service }: { service: Priced }) {
  const [tc, tu, currency] = await Promise.all([getTranslations("common"), getTranslations("units"), getCurrency()]);
  const minor = guestPriceMinor(service);
  return (
    <Price
      fromLabel={tc("from")}
      price={priceText(service)}
      listPrice={listPriceText(service)}
      unit={tu(service.priceUnit)}
      onRequestLabel={tc("onRequest")}
      listLabel={tc("priceNormal")}
      discountedLabel={tc("priceWithLocaga")}
      approx={minor !== null && currency !== "MAD" && <ApproxPrice minor={minor} currency={currency} className="text-[0.85em] opacity-80" />}
    />
  );
}

/** "−10 % avec LOCAGA" — nothing when the service has no discount (or no price). */
export async function ServiceDiscountBadge({ service, className }: { service: Priced; className?: string }) {
  if (!listPriceText(service)) return null;
  const [tc, locale] = await Promise.all([getTranslations("common"), getLocale()]);
  return <DiscountBadge label={tc("discountBadge", { percent: percentNumber(service.discountBps, locale) })} className={className} />;
}
