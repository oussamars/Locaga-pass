/**
 * Ranked horizontal bars in ONE hue (dataviz: "compare the parts → ranked bars, one
 * hue"). Plain HTML: bars ≤ 24px thick, 4px rounded data-end and square at the baseline,
 * value at the tip in text ink (never the data colour). Every value is printed, so
 * nothing depends on hovering, and screen readers get the list as text.
 */
export type BarItem = { key: string; label: string; value: number; display: string; note?: string };

/** tone: "count" (Atlantic blue: guests, requests) or "money" (gold: MAD). One hue per chart. */
export function BarList({ items, emptyMessage, ariaLabel, tone = "count" }: { items: BarItem[]; emptyMessage: string; ariaLabel: string; tone?: "count" | "money" }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (items.length === 0 || max === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }
  return (
    <ul className="space-y-3" aria-label={ariaLabel}>
      {items.map((item) => (
        <li key={item.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{item.label}</span>
            <span className="shrink-0 font-medium tabular-nums">
              {item.display}
              {item.note && <span className="ml-1.5 font-normal text-muted-foreground">{item.note}</span>}
            </span>
          </div>
          <div className="h-3 w-full rounded-r-[4px] bg-secondary/70" aria-hidden title={`${item.label}: ${item.display}`}>
            <div className={`h-full rounded-r-[4px] ${tone === "money" ? "bg-chart-money" : "bg-chart-1"}`} style={{ width: item.value > 0 ? `${Math.max(1, (item.value / max) * 100)}%` : 0 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
