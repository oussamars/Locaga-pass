"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { LOCALES, type Locale } from "@/i18n/locale";

/** FR/EN pill. Saves the choice in a cookie and re-renders the current page in place. */
export function LanguageSwitcher({ current, label, tone = "dark" }: { current: Locale; label: string; tone?: "dark" | "light" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(locale: Locale) {
    if (locale === current) return;
    startTransition(async () => {
      await setLocale(locale);
      router.refresh();
    });
  }

  const shell = tone === "dark" ? "bg-black/35 text-white backdrop-blur" : "bg-surface-2 text-ink";
  return (
    <div role="group" aria-label={label} aria-busy={pending} className={`flex rounded-full p-1 text-xs font-bold ${shell}`}>
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-pressed={locale === current}
          onClick={() => choose(locale)}
          className={`min-h-8 min-w-11 rounded-full px-3 uppercase transition-colors ${locale === current ? "bg-white text-[#0d2231]" : "hover:bg-white/15"}`}
        >
          {locale}
        </button>
      ))}
    </div>
  );
}
