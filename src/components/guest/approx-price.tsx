import { useLocale, useTranslations } from "next-intl";
import { approxUnits, formatApprox, type Currency } from "@/lib/currency";

/**
 * "≈ 32 €" beside a MAD amount (centimes); nothing when the guest's currency is MAD.
 * Screen readers hear "environ 32 euros" instead of the sign. Works in server and client components.
 */
export function ApproxPrice({ minor, currency, className = "" }: { minor: number; currency: Currency; className?: string }) {
  const t = useTranslations("currency");
  const locale = useLocale();
  const text = formatApprox(minor, currency, locale);
  const units = approxUnits(minor, currency);
  if (currency === "MAD" || text === null || units === null) return null;
  return (
    <span className={`font-normal whitespace-nowrap ${className}`}>
      <span aria-hidden data-testid="approx-price">{text}</span>
      <span className="sr-only">{t(`spoken_${currency}`, { count: units })}</span>
    </span>
  );
}
