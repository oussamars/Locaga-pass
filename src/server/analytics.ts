import "server-only";
import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";

/**
 * Admin analytics — every number is computed from database rows at request time.
 *
 * Definitions (keep in sync with the dashboard's labels):
 * - Visitors: distinct anonymous browser sessions with a page_view (no personal data).
 * - Service viewers: distinct sessions with a service_view.
 * - Requests / confirmed / completed: requests CREATED in the period, by their current status
 *   ("confirmed" counts requests that reached confirmation: status confirmed or completed).
 * - Completed sales (gross): sum of final amounts of requests COMPLETED in the period.
 *   This is sales volume — not LOCAGA revenue and not profit.
 * - LOCAGA earnings: for each completed request, final amount × LOCAGA margin, rounded half-up
 *   to the centime (same formula as marginAmount() in src/lib/money.ts). The margin is the one
 *   copied onto the request when it was completed; requests completed before a margin existed
 *   fall back to the service's current margin. Sales with no margin anywhere are NOT counted
 *   as earnings: they are reported separately as "margin not set".
 * - Days are calendar days in Africa/Casablanca (Agadir), not UTC.
 */

export const TIME_ZONE = "Africa/Casablanca";
export const RANGES = [7, 30, 90] as const;
export type RangeDays = (typeof RANGES)[number];

export type Kpis = {
  visitors: number;
  serviceViewers: number;
  requests: number;
  confirmed: number;
  completed: number;
  salesMinor: number;
  earningsMinor: number;
  /** Completed sales whose service has no margin set (excluded from earnings). */
  unmarginedSalesMinor: number;
  unmarginedCompleted: number;
};

export type DailyPoint = { day: string; visitors: number; requests: number; salesMinor: number; earningsMinor: number };
export type BreakdownRow = {
  key: string;
  label: { fr: string; en: string } | string;
  salesMinor: number;
  completed: number;
  requests: number;
  earningsMinor: number;
  /** Sales that have a margin (the base the earnings were computed on). */
  marginedSalesMinor: number;
  unmarginedSalesMinor: number;
};

export type Dashboard = {
  range: { days: RangeDays; from: string; to: string };
  current: Kpis;
  previous: Kpis;
  daily: DailyPoint[];
  byCategory: BreakdownRow[];
  byProperty: BreakdownRow[];
  topServices: BreakdownRow[];
  earningsByService: BreakdownRow[];
};

/** [start, end) bounds as SQL: local midnight `days` ago → local midnight tomorrow, offset by `shift` periods back. */
function bounds(days: number, shift: 0 | 1, today: string) {
  const startDay = sql`(${today}::date - ${days * (shift + 1) - 1}::int)`;
  const endDay = sql`(${today}::date - ${days * shift - 1}::int)`;
  return {
    start: sql`(${startDay}::timestamp at time zone ${TIME_ZONE})`,
    end: sql`(${endDay}::timestamp at time zone ${TIME_ZONE})`,
  };
}

const n = (v: unknown) => Number(v ?? 0);

/** Margin that applies to a completed request `r` of service `s` (null = not set). */
const MARGIN = sql.raw(`coalesce(r.margin_bps, s.margin_bps)`);
/** LOCAGA's share of one request, half-up to the centime; null when no margin. Mirrors marginAmount(). */
const EARNING = sql.raw(`((r.final_amount_minor::bigint * coalesce(r.margin_bps, s.margin_bps) + 5000) / 10000)`);

async function kpis(db: Database, organizationId: string, days: number, shift: 0 | 1, today: string): Promise<Kpis> {
  const { start, end } = bounds(days, shift, today);
  const rows = await db.execute<{
    visitors: string;
    service_viewers: string;
    requests: string;
    confirmed: string;
    completed: string;
    sales_minor: string;
    earnings_minor: string;
    unmargined_sales_minor: string;
    unmargined_completed: string;
  }>(sql`
    with done as (
      select r.final_amount_minor, ${MARGIN} as margin_bps, ${EARNING} as earning
      from service_requests r join services s on s.id = r.service_id
      where r.organization_id = ${organizationId} and r.status = 'completed'
        and r.completed_at >= ${start} and r.completed_at < ${end}
    )
    select
      (select count(distinct anon_session_id) from analytics_events
         where organization_id = ${organizationId} and type = 'page_view' and created_at >= ${start} and created_at < ${end}) as visitors,
      (select count(distinct anon_session_id) from analytics_events
         where organization_id = ${organizationId} and type = 'service_view' and created_at >= ${start} and created_at < ${end}) as service_viewers,
      (select count(*) from service_requests
         where organization_id = ${organizationId} and created_at >= ${start} and created_at < ${end}) as requests,
      (select count(*) from service_requests
         where organization_id = ${organizationId} and created_at >= ${start} and created_at < ${end}
           and status in ('confirmed', 'completed')) as confirmed,
      (select count(*) from service_requests
         where organization_id = ${organizationId} and created_at >= ${start} and created_at < ${end}
           and status = 'completed') as completed,
      (select coalesce(sum(final_amount_minor), 0) from done) as sales_minor,
      (select coalesce(sum(earning), 0) from done) as earnings_minor,
      (select coalesce(sum(final_amount_minor), 0) from done where margin_bps is null) as unmargined_sales_minor,
      (select count(*) from done where margin_bps is null) as unmargined_completed
  `);
  const r = rows[0]!;
  return {
    visitors: n(r.visitors),
    serviceViewers: n(r.service_viewers),
    requests: n(r.requests),
    confirmed: n(r.confirmed),
    completed: n(r.completed),
    salesMinor: n(r.sales_minor),
    earningsMinor: n(r.earnings_minor),
    unmarginedSalesMinor: n(r.unmargined_sales_minor),
    unmarginedCompleted: n(r.unmargined_completed),
  };
}

async function daily(db: Database, organizationId: string, days: number, today: string): Promise<DailyPoint[]> {
  const rows = await db.execute<{ day: string; visitors: string; requests: string; sales_minor: string; earnings_minor: string }>(sql`
    with days as (
      select generate_series(${today}::date - ${days - 1}::int, ${today}::date, interval '1 day')::date as day
    )
    select
      to_char(d.day, 'YYYY-MM-DD') as day,
      (select count(distinct anon_session_id) from analytics_events e
         where e.organization_id = ${organizationId} and e.type = 'page_view'
           and (e.created_at at time zone ${TIME_ZONE})::date = d.day) as visitors,
      (select count(*) from service_requests r
         where r.organization_id = ${organizationId}
           and (r.created_at at time zone ${TIME_ZONE})::date = d.day) as requests,
      (select coalesce(sum(final_amount_minor), 0) from service_requests r
         where r.organization_id = ${organizationId} and r.status = 'completed'
           and (r.completed_at at time zone ${TIME_ZONE})::date = d.day) as sales_minor,
      (select coalesce(sum(${EARNING}), 0) from service_requests r join services s on s.id = r.service_id
         where r.organization_id = ${organizationId} and r.status = 'completed'
           and (r.completed_at at time zone ${TIME_ZONE})::date = d.day) as earnings_minor
    from days d
    order by d.day
  `);
  return rows.map((r) => ({ day: r.day, visitors: n(r.visitors), requests: n(r.requests), salesMinor: n(r.sales_minor), earningsMinor: n(r.earnings_minor) }));
}

async function breakdown(db: Database, organizationId: string, days: number, today: string, by: "category" | "property" | "service"): Promise<BreakdownRow[]> {
  const { start, end } = bounds(days, 0, today);
  const [keyExpr, labelExpr, join] =
    by === "category"
      ? [sql`s.category::text`, sql`to_jsonb(s.category::text)`, sql``]
      : by === "property"
        ? [sql`p.id::text`, sql`to_jsonb(p.name)`, sql`join properties p on p.id = r.property_id`]
        : [sql`s.id::text`, sql`s.title`, sql``];
  const rows = await db.execute<{
    key: string;
    label: { fr: string; en: string } | string;
    sales_minor: string;
    completed: string;
    requests: string;
    earnings_minor: string;
    margined_sales_minor: string;
  }>(sql`
    select ${keyExpr} as key,
           min(${labelExpr}::text)::jsonb as label,
           coalesce(sum(r.final_amount_minor) filter (where r.status = 'completed' and r.completed_at >= ${start} and r.completed_at < ${end}), 0) as sales_minor,
           count(*) filter (where r.status = 'completed' and r.completed_at >= ${start} and r.completed_at < ${end}) as completed,
           count(*) filter (where r.created_at >= ${start} and r.created_at < ${end}) as requests,
           coalesce(sum(${EARNING}) filter (where r.status = 'completed' and r.completed_at >= ${start} and r.completed_at < ${end}), 0) as earnings_minor,
           coalesce(sum(r.final_amount_minor) filter (where r.status = 'completed' and r.completed_at >= ${start} and r.completed_at < ${end} and ${MARGIN} is not null), 0) as margined_sales_minor
    from service_requests r
    join services s on s.id = r.service_id
    ${join}
    where r.organization_id = ${organizationId}
      and ((r.created_at >= ${start} and r.created_at < ${end}) or (r.completed_at >= ${start} and r.completed_at < ${end}))
    group by ${keyExpr}
    order by sales_minor desc, requests desc
  `);
  return rows.map((r) => ({
    key: r.key,
    label: r.label,
    salesMinor: n(r.sales_minor),
    completed: n(r.completed),
    requests: n(r.requests),
    earningsMinor: n(r.earnings_minor),
    marginedSalesMinor: n(r.margined_sales_minor),
    unmarginedSalesMinor: n(r.sales_minor) - n(r.margined_sales_minor),
  }));
}

/** "Today" in Agadir as YYYY-MM-DD (overridable for tests). */
export function agadirToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export async function getDashboard(db: Database, organizationId: string, days: RangeDays, today = agadirToday()): Promise<Dashboard> {
  const [current, previous, dailySeries, byCategory, byProperty, topServices] = await Promise.all([
    kpis(db, organizationId, days, 0, today),
    kpis(db, organizationId, days, 1, today),
    daily(db, organizationId, days, today),
    breakdown(db, organizationId, days, today, "category"),
    breakdown(db, organizationId, days, today, "property"),
    breakdown(db, organizationId, days, today, "service"),
  ]);
  const from = dailySeries[0]?.day ?? today;
  // Earnings per service: every service with a completed sale in the period (not only the top 5).
  const earningsByService = topServices.filter((r) => r.completed > 0).sort((a, b) => b.earningsMinor - a.earningsMinor || b.salesMinor - a.salesMinor);
  return { range: { days, from, to: today }, current, previous, daily: dailySeries, byCategory, byProperty, topServices: topServices.slice(0, 5), earningsByService };
}
