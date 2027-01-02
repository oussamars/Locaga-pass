import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { HeaderSwitches } from "./header-switches";

/** Compact header for inner guest pages: back link, title, currency and language switches. */
export function PageHeader({
  backHref,
  backLabel,
  title,
  subtitle,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="bg-primary px-4 pt-4 pb-6 text-primary-foreground">
      <div className="flex items-center justify-between gap-3">
        <Link href={backHref} aria-label={backLabel} className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <HeaderSwitches />
      </div>
      <h1 className="font-display mt-4 text-[2.2rem] leading-[1.05]">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-white/80">{subtitle}</p>}
    </header>
  );
}
