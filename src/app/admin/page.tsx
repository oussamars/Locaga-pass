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

  // Tinted tiles: soft background + solid icon chip in the status hue (same colours as the badges).
  const kpis = [
    { label: "New requests", value: String(counts.new), hint: "Waiting for a reply", href: "/admin/requests?status=new", icon: Inbox, tile: "bg-info-soft", ink: "text-info", chip: "bg-info" },
    { label: "Confirmed", value: String(counts.confirmed), hint: "To deliver", href: "/admin/requests?status=confirmed", icon: CalendarCheck, tile: "bg-warning-soft", ink: "text-warning", chip: "bg-warning" },
    { label: "Completed", value: String(counts.completed), hint: "Delivered services", href: "/admin/requests?status=completed", icon: BadgeCheck, tile: "bg-success-soft", ink: "text-success", chip: "bg-success" },
    { label: "Completed sales (gross)", value: formatMad(sales, { cents: false }), hint: "Sales volume, not profit", href: "/admin/requests?status=completed", icon: Wallet, tile: "bg-gradient-to-br from-sand-tile to-sand", ink: "text-deep", chip: "bg-deep" },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome banner: continues the navy sidebar into the page. */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rail via-rail to-primary-hover px-7 py-8 text-white shadow-[0_24px_50px_-28px_rgb(6_28_43/0.8)] sm:px-10">
        <div aria-hidden className="absolute -top-24 -right-16 size-72 rounded-full bg-[radial-gradient(circle,rgb(201_163_107/0.45),rgb(201_163_107/0)_68%)]" />
        <div aria-hidden className="absolute right-10 -bottom-20 size-44 rounded-full border border-gold-2/25" />
        <span aria-hidden className="mb-4 block h-px w-12 bg-gold-2" />
        <h1 className="relative font-display text-4xl sm:text-5xl">Bonjour, {actor.displayName}</h1>
        <p className="relative mt-2 text-rail-ink">
          What needs your attention today.{" "}
          <Link href="/admin/analytics" className="font-semibold text-gold-2 hover:underline">
            See analytics →
          </Link>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              href={k.href}
              className={`rounded-2xl p-5 shadow-[0_1px_2px_rgb(8_54_82/0.05),0_14px_30px_-22px_rgb(8_54_82/0.35)] ring-1 ring-black/[0.03] transition-transform hover:-translate-y-0.5 ${k.tile}`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className={`text-sm font-semibold ${k.ink}`}>{k.label}</p>
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-white shadow-sm ${k.chip}`} aria-hidden>
                  <Icon className="size-[1.15rem]" />
                </span>
              </div>
              <p className="mt-4 text-3xl font-semibold tracking-tight text-ink tabular-nums" data-testid={`kpi-${k.label}`}>{k.value}</p>
              <p className={`mt-1 text-xs ${k.ink}`}>{k.hint}</p>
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
