import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/locale";
import { LanguageSwitcher } from "./language-switcher";

/** Compact header for inner guest pages: back link, title, language switch. */
export function PageHeader({
  backHref,
  backLabel,
  title,
  subtitle,
  locale,
  languageLabel,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  locale: Locale;
  languageLabel: string;
}) {
  return (
    <header className="bg-primary px-4 pt-4 pb-6 text-primary-foreground">
      <div className="flex items-center justify-between">
        <Link href={backHref} aria-label={backLabel} className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <LanguageSwitcher current={locale} label={languageLabel} />
      </div>
      <h1 className="font-display mt-4 text-[2.2rem] leading-[1.05]">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-white/80">{subtitle}</p>}
    </header>
  );
}
