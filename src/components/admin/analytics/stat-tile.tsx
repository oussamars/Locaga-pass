import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";

/** Accent per tile: a top bar and an icon chip in one hue (decorative; the label carries meaning). */
const TONES = {
  info: { bar: "bg-chart-1", chip: "bg-info-soft text-info" },
  warning: { bar: "bg-gold", chip: "bg-warning-soft text-warning" },
  success: { bar: "bg-success", chip: "bg-success-soft text-success" },
  money: { bar: "bg-chart-money", chip: "bg-sand-tile text-deep" },
} as const;

/**
 * KPI stat tile (dataviz "stat tile" contract): label · value · delta vs a named period.
 * The delta's colour is paired with an arrow icon and a sign, never colour alone.
 */
export function StatTile({
  label,
  value,
  current,
  previous,
  periodLabel,
  hint,
  icon: Icon,
  tone = "info",
}: {
  label: string;
  value: string;
  current: number;
  previous: number;
  periodLabel: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: keyof typeof TONES;
}) {
  const change = previous === 0 ? null : (current - previous) / previous;
  const up = change !== null && change > 0.005;
  const down = change !== null && change < -0.005;
  const DeltaIcon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  const deltaTone = up ? "bg-success-soft text-success" : down ? "bg-destructive/10 text-destructive" : "bg-neutral-soft text-neutral";
  const deltaText = change === null ? (current > 0 ? "new" : "—") : `${change > 0 ? "+" : ""}${Math.round(change * 100)}%`;
  const t = TONES[tone];

  return (
    <div className="admin-card relative overflow-hidden p-5" data-testid={`stat-${label}`}>
      <span className={`absolute inset-x-0 top-0 h-1 ${t.bar}`} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {Icon && (
          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${t.chip}`} aria-hidden>
            <Icon className="size-[1.1rem]" />
          </span>
        )}
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${deltaTone}`}>
          <DeltaIcon className="size-3.5" aria-hidden />
          {deltaText}
        </span>
        <span className="text-muted-foreground">vs {periodLabel}</span>
      </p>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
