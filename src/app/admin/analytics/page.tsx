import type { Metadata } from "next";
import { AlertTriangle, BadgeCheck, HandCoins, Inbox, Percent, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { BarList } from "@/components/admin/analytics/bar-list";
import { StatTile } from "@/components/admin/analytics/stat-tile";
import { TrendChart } from "@/components/admin/analytics/trend-chart";
import { getDb } from "@/db/client";
import { formatMad, formatPercent } from "@/lib/money";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/server/auth";
import { getDashboard, RANGES, type RangeDays } from "@/server/analytics";

export const metadata: Metadata = { title: "Analytics" };

const CATEGORY: Record<string, string> = { activity: "Activities & excursions", car_rental: "Car rental", transfer: "Transfers", home_service: "Home services" };
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");
const mad = (minor: number) => formatMad(minor, { cents: false });
/** Effective margin = earnings ÷ the sales they were computed on (a weighted average if the margin changed). */
const marginBpsOf = (earnings: number, base: number) => (base > 0 ? Math.round((earnings * 10_000) / base) : null);
const marginOf = (earnings: number, base: number) => {
  const bps = marginBpsOf(earnings, base);
  return bps === null ? null : formatPercent(bps);
};
const serviceName = (label: { fr: string; en: string } | string) => (typeof label === "string" ? label : label.en || label.fr);

function parseRange(value: string | string[] | undefined): RangeDays {
  const n = Number(value);
  return (RANGES as readonly number[]).includes(n) ? (n as RangeDays) : 30;
}

export default async function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  const actor = await requireRole("admin");
  const days = parseRange((await searchParams).range);
  const d = await getDashboard(getDb(), actor.organizationId, days);
  const { current: c, previous: p } = d;
  const period = `previous ${days} days`;
  const fmtDate = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

  const funnel = [
    { key: "visitors", label: "Visited a guest page", value: c.visitors },
    { key: "viewers", label: "Viewed a service", value: c.serviceViewers },
    { key: "requests", label: "Sent a request", value: c.requests },
    { key: "confirmed", label: "Confirmed by LOCAGA", value: c.confirmed },
    { key: "completed", label: "Completed", value: c.completed },
  ].map((s) => ({ ...s, display: String(s.value), note: s.key === "visitors" ? undefined : pct(s.value, c.visitors) }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Analytics</h1>
          <p className="text-muted-foreground">
            {fmtDate(d.range.from)} – {fmtDate(d.range.to)} · Agadir time · computed live from guest activity and requests
          </p>
        </div>
        {/* Filters: one row, above everything they scope (dataviz interaction rule) */}
        <nav aria-label="Date range" className="inline-flex rounded-xl border bg-card p-1 text-sm shadow-[0_1px_2px_rgb(8_54_82/0.06)]">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/admin/analytics?range=${r}`}
              aria-current={r === days ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${r === days ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
            >
              Last {r} days
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Unique visitors" value={c.visitors.toLocaleString("en-GB")} current={c.visitors} previous={p.visitors} periodLabel={period} hint="Guest devices that opened a property page" icon={Users} tone="info" />
        <StatTile label="Requests" value={String(c.requests)} current={c.requests} previous={p.requests} periodLabel={period} hint={`${pct(c.requests, c.visitors)} of visitors sent a request`} icon={Inbox} tone="warning" />
        <StatTile label="Completed" value={String(c.completed)} current={c.completed} previous={p.completed} periodLabel={period} hint={`${pct(c.completed, c.requests)} of requests completed`} icon={BadgeCheck} tone="success" />
        <StatTile label="Completed sales (gross)" value={mad(c.salesMinor)} current={c.salesMinor} previous={p.salesMinor} periodLabel={period} hint="Sales volume — not revenue or profit" icon={Wallet} tone="money" />
      </div>

      <TrendChart points={d.daily} />

      {/* What LOCAGA actually kept: final amount paid × each service's LOCAGA margin. */}
      <section aria-labelledby="earnings-title" className="space-y-4">
        <div>
          <h2 id="earnings-title" className="font-display text-3xl">LOCAGA earnings</h2>
          <p className="text-sm text-muted-foreground">
            For each completed request: amount paid by the guest × the service&apos;s LOCAGA margin. Set the margin on each service in{" "}
            <Link href="/admin/services" className="font-medium text-accent-ink underline">Services</Link>.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="Paid by guests" value={mad(c.salesMinor)} current={c.salesMinor} previous={p.salesMinor} periodLabel={period} hint="Final amounts of completed requests" icon={Wallet} tone="money" />
          <StatTile
            label="LOCAGA earnings"
            value={mad(c.earningsMinor)}
            current={c.earningsMinor}
            previous={p.earningsMinor}
            periodLabel={period}
            hint={c.unmarginedCompleted > 0 ? "Only sales with a margin set" : "What LOCAGA keeps after paying providers"}
            icon={HandCoins}
            tone="success"
          />
          <StatTile
            label="Average margin"
            value={marginOf(c.earningsMinor, c.salesMinor - c.unmarginedSalesMinor) ?? "—"}
            current={marginBpsOf(c.earningsMinor, c.salesMinor - c.unmarginedSalesMinor) ?? 0}
            previous={marginBpsOf(p.earningsMinor, p.salesMinor - p.unmarginedSalesMinor) ?? 0}
            periodLabel={period}
            hint="Earnings ÷ sales that have a margin"
            icon={Percent}
            tone="warning"
          />
        </div>

        {c.unmarginedCompleted > 0 && (
          <p role="status" className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning" data-testid="earnings-missing-margin">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {c.unmarginedCompleted} completed {c.unmarginedCompleted === 1 ? "sale" : "sales"} ({mad(c.unmarginedSalesMinor)}) {c.unmarginedCompleted === 1 ? "has" : "have"} no margin set, so{" "}
              {c.unmarginedCompleted === 1 ? "it is" : "they are"} not counted in earnings. Set the margin on the service (marked &ldquo;Not set&rdquo; below).
            </span>
          </p>
        )}

        <div className="admin-card overflow-hidden">
          {d.earningsByService.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No completed sales in this period.</p>
          ) : (
            <Table>
              <caption className="sr-only">LOCAGA earnings per service</caption>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead className="text-right">Completed</TableHead>
                  <TableHead className="text-right">Paid by guests</TableHead>
                  <TableHead className="text-right">Margin</TableHead>
                  <TableHead className="text-right">LOCAGA earned</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.earningsByService.map((r) => {
                  const margin = marginOf(r.earningsMinor, r.marginedSalesMinor);
                  return (
                    <TableRow key={r.key} data-testid="earnings-row">
                      <TableCell>
                        <Link href={`/admin/services/${r.key}`} className="font-medium hover:underline">
                          {serviceName(r.label)}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.completed}</TableCell>
                      <TableCell className="text-right tabular-nums">{mad(r.salesMinor)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {margin ?? <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">Not set</span>}
                        {margin && r.unmarginedSalesMinor > 0 && <span className="block text-xs text-muted-foreground">on {mad(r.marginedSalesMinor)}</span>}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{margin ? mad(r.earningsMinor) : "—"}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-semibold">Total</TableCell>
                  <TableCell className="text-right tabular-nums">{d.earningsByService.reduce((n, r) => n + r.completed, 0)}</TableCell>
                  <TableCell className="text-right tabular-nums">{mad(c.salesMinor)}</TableCell>
                  <TableCell className="text-right tabular-nums">{marginOf(c.earningsMinor, c.salesMinor - c.unmarginedSalesMinor) ?? "—"}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums" data-testid="earnings-total">{mad(c.earningsMinor)}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="admin-card p-6">
          <h2 className="font-display text-xl">Guest journey</h2>
          <p className="mb-4 text-sm text-muted-foreground">From opening the page to a completed service. Percentages are of visitors.</p>
          <BarList items={funnel} emptyMessage="No guest activity in this period." ariaLabel="Guest journey funnel" />
        </section>

        <section className="admin-card p-6">
          <h2 className="font-display text-xl">Completed sales by category</h2>
          <p className="mb-4 text-sm text-muted-foreground">Gross sales volume of services completed in the period.</p>
          <BarList
            items={d.byCategory.map((r) => ({ key: r.key, label: CATEGORY[r.key] ?? r.key, value: r.salesMinor, display: mad(r.salesMinor), note: `${r.completed} done` }))}
            emptyMessage="No completed sales in this period."
            ariaLabel="Completed sales by category"
            tone="money"
          />
        </section>

        <section className="admin-card p-6">
          <h2 className="font-display text-xl">Completed sales by property</h2>
          <p className="mb-4 text-sm text-muted-foreground">Which apartments generate the most extra sales.</p>
          <BarList
            items={d.byProperty.map((r) => ({ key: r.key, label: String(r.label), value: r.salesMinor, display: mad(r.salesMinor), note: `${r.requests} req.` }))}
            emptyMessage="No completed sales in this period."
            ariaLabel="Completed sales by property"
            tone="money"
          />
        </section>

        <section className="admin-card p-6">
          <h2 className="font-display text-xl">Top services</h2>
          <p className="mb-4 text-sm text-muted-foreground">Ranked by completed sales in the period.</p>
          <BarList
            items={d.topServices.map((r) => {
              const label = typeof r.label === "string" ? r.label : r.label.en || r.label.fr;
              return { key: r.key, label, value: r.salesMinor, display: mad(r.salesMinor), note: `${r.requests} req.` };
            })}
            emptyMessage="No completed sales in this period."
            ariaLabel="Top services by completed sales"
            tone="money"
          />
        </section>
      </div>

      <section className="rounded-2xl border border-dashed border-input bg-secondary/40 p-6 text-sm text-muted-foreground">
        <h2 className="mb-2 font-semibold text-foreground">How these numbers are calculated</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Unique visitors</strong>: distinct browsers (anonymous cookie, no personal data) that opened a guest page.</li>
          <li><strong>Requests / confirmed / completed</strong>: requests created in the period and their current status.</li>
          <li><strong>Completed sales (gross)</strong>: final amounts entered by staff for requests completed in the period. This is the value of services sold, not LOCAGA&apos;s margin.</li>
          <li>
            <strong>LOCAGA earnings</strong>: for each completed request, the final amount × the service&apos;s LOCAGA margin, rounded to the centime. The margin is saved on the request when it is completed, so changing it later
            does not rewrite the past (requests completed before a margin was set use the service&apos;s current margin). Sales with no margin are not counted.
          </li>
          <li>Visitor and request counts measure different things (devices vs requests), so the journey is indicative.</li>
        </ul>
      </section>
    </div>
  );
}
