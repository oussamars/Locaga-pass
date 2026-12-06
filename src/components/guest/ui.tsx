import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

/* Small presentational building blocks shared by guest pages. */

export function SectionHeader({ eyebrow, title, id, action }: { eyebrow?: string; title: string; id: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 px-1">
      <div>
        {eyebrow && <p className="text-[0.7rem] font-bold tracking-[0.18em] text-accent-ink uppercase">{eyebrow}</p>}
        <h2 id={id} className="font-display mt-1 text-[1.9rem] leading-[1.05]">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

/** Friction-reducing line placed next to request CTAs. */
export function Reassurance({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <ShieldCheck className="size-3.5 shrink-0 text-accent-ink" aria-hidden />
      {children}
    </p>
  );
}

/** "dès 380 MAD / pers." — `price` is already formatted; pass null for "on request". */
export function Price({ fromLabel, price, unit, onRequestLabel }: { fromLabel: string; price: string | null; unit: string; onRequestLabel: string }) {
  if (!price) return <span className="font-bold whitespace-nowrap">{onRequestLabel}</span>;
  return (
    <span className="whitespace-nowrap">
      <span className="text-[0.8em] opacity-80">{fromLabel} </span>
      <span className="font-bold">{price}</span>
      {unit && <span className="text-[0.8em] opacity-80"> {unit}</span>}
    </span>
  );
}
