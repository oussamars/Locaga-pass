import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { RequestsTable } from "@/components/admin/requests-table";
import { getDb } from "@/db/client";
import { formatMad } from "@/lib/money";
import { requireRole } from "@/server/auth";
import { completedSalesMinor, countRequestsByStatus, listRequestsForAdmin } from "@/server/requests";

// Same segment as the admin layout, so its title template doesn't apply here: set it in full.
export const metadata: Metadata = { title: { absolute: "Overview · LOCAGA Admin" } };

export default async function AdminOverview() {
  const actor = await requireRole("admin");
  const db = getDb();
  const [counts, sales, latestNew] = await Promise.all([
    countRequestsByStatus(db, actor.organizationId),
    completedSalesMinor(db, actor.organizationId),
    listRequestsForAdmin(db, actor.organizationId, "new", 5),
  ]);

  const kpis = [
    { label: "New requests", value: String(counts.new), hint: "Waiting for a reply", href: "/admin/requests?status=new" },
    { label: "Confirmed", value: String(counts.confirmed), hint: "To deliver", href: "/admin/requests?status=confirmed" },
    { label: "Completed", value: String(counts.completed), hint: "Delivered services", href: "/admin/requests?status=completed" },
    { label: "Completed sales (gross)", value: formatMad(sales, { cents: false }), hint: "Sales volume, not profit", href: "/admin/requests?status=completed" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl">Bonjour, {actor.displayName}</h1>
        <p className="text-muted-foreground">
          What needs your attention today.{" "}
          <Link href="/admin/analytics" className="font-medium text-primary hover:underline">
            See analytics →
          </Link>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="rounded-xl border bg-card p-4 transition-colors hover:border-primary/40">
            <p className="text-sm text-muted-foreground">{k.label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums" data-testid={`kpi-${k.label}`}>{k.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{k.hint}</p>
          </Link>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="text-lg font-semibold">Latest new requests</h2>
          <Link href="/admin/requests" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Open inbox <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <RequestsTable rows={latestNew} emptyMessage="No new requests. You're all caught up." />
      </section>
    </div>
  );
}
