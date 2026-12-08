"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { formatMad } from "@/lib/money";

/*
 * Daily trend — ONE series at a time (dataviz rule: never two y-axes). A metric switch
 * replaces a dual-axis chart. Single hue (chart-1), 2px line, ~10% area wash, hairline
 * solid grid, crosshair tooltip snapping to the day. A data table mirrors the chart.
 */

type Point = { day: string; visitors: number; requests: number; salesMinor: number; earningsMinor: number };
type Metric = "visitors" | "requests" | "sales" | "earnings";

const METRICS: Record<Metric, { label: string; title: string; value: (p: Point) => number; format: (v: number) => string }> = {
  visitors: { label: "Visitors", title: "Unique visitors per day", value: (p) => p.visitors, format: (v) => String(v) },
  requests: { label: "Requests", title: "Requests received per day", value: (p) => p.requests, format: (v) => String(v) },
  sales: { label: "Sales", title: "Completed sales per day (gross, MAD)", value: (p) => p.salesMinor / 100, format: (v) => formatMad(Math.round(v * 100), { cents: false }) },
  earnings: { label: "Earnings", title: "LOCAGA earnings per day (MAD, after margin)", value: (p) => p.earningsMinor / 100, format: (v) => formatMad(Math.round(v * 100), { cents: false }) },
};

const isMoney = (metric: Metric) => metric === "sales" || metric === "earnings";

const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDay = (iso: string) => dayFmt.format(new Date(`${iso}T12:00:00Z`));
const compact = new Intl.NumberFormat("en-GB", { notation: "compact", maximumFractionDigits: 1 });

// Blue = guests & requests, gold = money (validated pair, see --chart-money in globals.css).
const chartConfigFor = (metric: Metric) => ({ value: { label: "Value", color: isMoney(metric) ? "var(--chart-money)" : "var(--chart-1)" } }) satisfies ChartConfig;

export function TrendChart({ points }: { points: Point[] }) {
  const [metric, setMetric] = useState<Metric>("visitors");
  const m = METRICS[metric];
  const data = points.map((p) => ({ day: p.day, value: m.value(p) }));
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const lastDay = data.at(-1)?.day;

  return (
    <section className="admin-card p-6" aria-labelledby="trend-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="trend-title" className="font-display text-xl">{m.title}</h2>
          <p className="text-sm text-muted-foreground">
            Total: <span className="font-medium text-foreground">{m.format(total)}</span> · today is still in progress
          </p>
        </div>
        <div role="radiogroup" aria-label="Metric" className="inline-flex rounded-xl border bg-card p-1 text-sm shadow-[0_1px_2px_rgb(8_54_82/0.06)]">
          {(Object.keys(METRICS) as Metric[]).map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={metric === key}
              onClick={() => setMetric(key)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${metric === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
            >
              {METRICS[key].label}
            </button>
          ))}
        </div>
      </div>

      <ChartContainer config={chartConfigFor(metric)} className="mt-4 h-64 w-full">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="0" />
          <XAxis dataKey="day" tickFormatter={fmtDay} tickLine={false} axisLine={false} minTickGap={24} tickMargin={8} />
          <YAxis width={48} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(v: number) => (v >= 10_000 ? compact.format(v) : String(v))} />
          <ChartTooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as { day: string; value: number } | undefined;
              if (!active || !p) return null;
              return (
                <div className="rounded-lg border bg-card px-3 py-2 text-sm shadow-md">
                  <p className="font-semibold tabular-nums">{m.format(p.value)}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={`inline-block h-0.5 w-3 rounded ${isMoney(metric) ? "bg-chart-money" : "bg-chart-1"}`} aria-hidden /> {m.label} · {p.day === lastDay ? "today, so far" : fmtDay(p.day)}
                  </p>
                </div>
              );
            }}
          />
          <Area
            dataKey="value"
            type="monotone"
            stroke="var(--color-value)"
            strokeWidth={2}
            fill="var(--color-value)"
            fillOpacity={0.12}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ChartContainer>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show data table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border">
          <table className="w-full text-left">
            <caption className="sr-only">{m.title}</caption>
            <thead className="sticky top-0 bg-rail text-xs text-rail-ink">
              <tr>
                <th scope="col" className="px-3 py-1.5 font-medium">Day</th>
                <th scope="col" className="px-3 py-1.5 text-right font-medium">{m.label}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.day} className="border-t">
                  <td className="px-3 py-1.5">{fmtDay(d.day)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{m.format(d.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
