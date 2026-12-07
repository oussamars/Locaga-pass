import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

/**
 * KPI stat tile (dataviz "stat tile" contract): label · value · delta vs a named period.
 * The delta's colour is paired with an arrow icon and a sign, never colour alone.
 */
export function StatTile({ label, value, current, previous, periodLabel, hint }: { label: string; value: string; current: number; previous: number; periodLabel: string; hint?: string }) {
  const change = previous === 0 ? null : (current - previous) / previous;
  const up = change !== null && change > 0.005;
  const down = change !== null && change < -0.005;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  const tone = up ? "text-emerald-700" : down ? "text-rose-700" : "text-muted-foreground";
  const deltaText =
    change === null ? (current > 0 ? "new" : "—") : `${change > 0 ? "+" : ""}${Math.round(change * 100)}%`;

  return (
    <div className="rounded-xl border bg-card p-4" data-testid={`stat-${label}`}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
      <p className={`mt-1 flex items-center gap-1 text-xs font-medium ${tone}`}>
        <Icon className="size-3.5" aria-hidden />
        <span>{deltaText}</span>
        <span className="font-normal text-muted-foreground">vs {periodLabel}</span>
      </p>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
