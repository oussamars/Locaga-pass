import type { Metadata } from "next";
import Link from "next/link";
import { RequestsTable } from "@/components/admin/requests-table";
import { getDb } from "@/db/client";
import { requireRole } from "@/server/auth";
import { countRequestsByStatus, listRequestsForAdmin, STATUS_FILTERS, type StatusFilter } from "@/server/requests";

export const metadata: Metadata = { title: "Requests" };

const TABS: Array<{ key: StatusFilter; label: string }> = [
  { key: "open", label: "Open" },
  { key: "new", label: "New" },
  { key: "confirmed", label: "Confirmed" },
  { key: "completed", label: "Completed" },
  { key: "closed", label: "Rejected / cancelled" },
  { key: "all", label: "All" },
];

function parseFilter(value: string | string[] | undefined): StatusFilter {
  return typeof value === "string" && (value === "all" || value in STATUS_FILTERS) ? (value as StatusFilter) : "open";
}

export default async function RequestsInbox({ searchParams }: PageProps<"/admin/requests">) {
  const actor = await requireRole("admin");
  const filter = parseFilter((await searchParams).status);
  const db = getDb();
  const [rows, counts] = await Promise.all([listRequestsForAdmin(db, actor.organizationId, filter), countRequestsByStatus(db, actor.organizationId)]);
  const tabCount = (key: StatusFilter) => (key === "all" ? Object.values(counts).reduce((a, b) => a + b, 0) : STATUS_FILTERS[key].reduce((n, s) => n + counts[s], 0));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Service requests</h1>
        <p className="text-muted-foreground">Requests sent by guests from their apartment page. Nothing is booked until you confirm.</p>
      </div>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = tab.key === filter;
          return (
            <Link
              key={tab.key}
              href={`/admin/requests?status=${tab.key}`}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium ${active ? "bg-primary text-primary-foreground shadow-[0_6px_16px_-8px_rgb(8_54_82/0.6)]" : "border bg-card text-foreground hover:border-primary/30"}`}
            >
              {tab.label}
              <span className={`rounded-full px-1.5 text-xs font-semibold tabular-nums ${active ? "bg-gold-2 text-deep" : "bg-secondary text-muted-foreground"}`}>{tabCount(tab.key)}</span>
            </Link>
          );
        })}
      </nav>

      <RequestsTable rows={rows} emptyMessage="No requests in this view yet." />
    </div>
  );
}
