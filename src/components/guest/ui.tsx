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

/**
 * "dès 380 MAD / pers." — `price` is already formatted; pass null for "on request".
 * With a LOCAGA discount, `listPrice` is the normal price: it is shown struck through
 * before the discounted `price`. Screen readers hear "normal price … / price with LOCAGA …"
 * (the strike-through alone isn't announced).
 * `approx` is the same price in the guest's currency; it wraps to its own line on narrow cards.
 */
export function Price({
  fromLabel,
  price,
  unit,
  onRequestLabel,
  listPrice = null,
  listLabel,
  discountedLabel,
  approx = null,
}: {
  fromLabel: string;
  price: string | null;
  unit: string;
  onRequestLabel: string;
  listPrice?: string | null;
  listLabel?: string;
  discountedLabel?: string;
  approx?: ReactNode;
}) {
  if (!price) return <span className="font-bold whitespace-nowrap">{onRequestLabel}</span>;
  if (!listPrice) {
    return (
      <span>
        <span className="whitespace-nowrap">
          <span className="text-[0.8em] opacity-80">{fromLabel} </span>
          <span className="font-bold" data-testid="price">{price}</span>
          {unit && <span className="text-[0.8em] opacity-80"> {unit}</span>}
        </span>
        {approx && <> {approx}</>}
      </span>
    );
  }
  // Two unbreakable groups: "dès ~~380 MAD~~" and "342 MAD / pers." may wrap between
  // them on narrow cards, never inside an amount.
  return (
    <span>
      <span className="whitespace-nowrap">
        <span className="text-[0.8em] opacity-80">{fromLabel} </span>
        <span className="sr-only">{listLabel} </span>
        <del className="text-[0.85em] opacity-70" data-testid="list-price">{listPrice}</del>
      </span>{" "}
      <span className="whitespace-nowrap">
        <span className="sr-only">{discountedLabel} </span>
        <span className="font-bold" data-testid="price">{price}</span>
        {unit && <span className="text-[0.8em] opacity-80"> {unit}</span>}
      </span>
      {approx && <> {approx}</>}
    </span>
  );
}

/** "−10 % avec LOCAGA" badge (terracotta, white text 4.9:1). */
export function DiscountBadge({ label, className = "" }: { label: string; className?: string }) {
  return (
    <span data-testid="discount-badge" className={`inline-flex items-center rounded-full bg-sunset px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-on-sunset ${className}`}>
      {label}
    </span>
  );
}
