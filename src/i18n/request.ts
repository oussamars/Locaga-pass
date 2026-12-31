import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, isLocale, negotiateLocale } from "./locale";

/**
 * next-intl request configuration ("without i18n routing" setup):
 * the locale comes from the NEXT_LOCALE cookie or the phone's language, not the URL.
 * An explicit `getTranslations({ locale })` wins: staff messages are written in the
 * GUEST's language, whatever the language of the staff member's browser.
 */
export default getRequestConfig(async ({ locale: explicit }) => {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const locale = isLocale(explicit) ? explicit : negotiateLocale(cookieStore.get(LOCALE_COOKIE)?.value, headerStore.get("accept-language"));
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: "Africa/Casablanca",
  };
});
