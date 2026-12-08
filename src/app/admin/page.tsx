import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, CalendarCheck, Inbox, Wallet } from "lucide-react";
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
    { label: "New requests", value: String(counts.new), hint: "Waiting for a reply", href: "/admin/requests?status=new", icon: Inbox, tone: "bg-info-soft text-info" },
    { label: "Confirmed", value: String(counts.confirmed), hint: "To deliver", href: "/admin/requests?status=confirmed", icon: CalendarCheck, tone: "bg-warning-soft text-warning" },
    { label: "Completed", value: String(counts.completed), hint: "Delivered services", href: "/admin/requests?status=completed", icon: BadgeCheck, tone: "bg-success-soft text-success" },
    { label: "Completed sales (gross)", value: formatMad(sales, { cents: false }), hint: "Sales volume, not profit", href: "/admin/requests?status=completed", icon: Wallet, hero: true },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl">Bonjour, {actor.displayName}</h1>
        <p className="text-muted-foreground">
          What needs your attention today.{" "}
          <Link href="/admin/analytics" className="font-medium text-primary hover:underline">
            See analytics →
          </Link>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          const hero = "hero" in k;
          return (
            <Link
              key={k.label}
              href={k.href}
              className={
                hero
                  ? "rounded-2xl bg-gradient-to-br from-rail to-primary-hover p-5 text-white shadow-[0_18px_40px_-20px_rgb(6_28_43/0.7)] transition-transform hover:-translate-y-0.5"
                  : "admin-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/30"
              }
            >
              <div className="flex items-start justify-between gap-3">
                <p className={`text-sm ${hero ? "text-rail-ink" : "text-muted-foreground"}`}>{k.label}</p>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${hero ? "bg-gold-2 text-deep" : k.tone}`} aria-hidden>
                  <Icon className="size-[1.1rem]" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums" data-testid={`kpi-${k.label}`}>{k.value}</p>
              <p className={`mt-1 text-xs ${hero ? "text-rail-ink" : "text-muted-foreground"}`}>{k.hint}</p>
            </Link>
          );
        })}
      </div>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-2xl">Latest new requests</h2>
          <Link href="/admin/requests" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Open inbox <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <RequestsTable rows={latestNew} emptyMessage="No new requests. You're all caught up." />
      </section>
    </div>
  );
}
