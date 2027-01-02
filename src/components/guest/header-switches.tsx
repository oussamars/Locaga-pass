import { getLocale, getTranslations } from "next-intl/server";
import { getCurrency } from "@/i18n/currency-server";
import type { Locale } from "@/i18n/locale";
import { CurrencySwitcher } from "./currency-switcher";
import { LanguageSwitcher } from "./language-switcher";

/** Currency + language, top right of every guest page. They stack on very narrow phones (320 px). */
export async function HeaderSwitches() {
  const [locale, currency, tc] = await Promise.all([getLocale() as Promise<Locale>, getCurrency(), getTranslations("common")]);
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <CurrencySwitcher current={currency} />
      <LanguageSwitcher current={locale} label={tc("languageLabel")} />
    </div>
  );
}
