import type { Metadata } from "next";
import { Plus, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PublishBadge } from "@/components/admin/catalog-badges";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDb } from "@/db/client";
import { formatMad, formatPercent } from "@/lib/money";
import { requireRole } from "@/server/auth";
import { listServicesForAdmin } from "@/server/catalog";
import { CATEGORY_HEADING, HEALTHCARE_CATEGORIES } from "@/lib/categories";

export const metadata: Metadata = { title: "Services" };

// Admin order (unchanged): activities first, then cars, transfers, home; healthcare, then beauty last.
const ORDER = ["activity", "car_rental", "transfer", "home_service", ...HEALTHCARE_CATEGORIES, "beauty"] as const;
const UNIT: Record<string, string> = { per_day: "/ day", per_person: "/ person", per_trip: "/ trip", flat: "", on_request: "" };

export default async function ServicesPage() {
  const actor = await requireRole("admin");
  const rows = await listServicesForAdmin(getDb(), actor.organizationId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Services</h1>
          <p className="text-muted-foreground">The catalogue shown to guests on every published property.</p>
        </div>
        <Button asChild>
          <Link href="/admin/services/new">
            <Plus aria-hidden /> New service
          </Link>
        </Button>
      </div>

      {ORDER.map((category) => {
        const items = rows.filter((r) => r.category === category);
        if (items.length === 0) return null;
        return (
          <section key={category} className="space-y-3">
            <h2 className="flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-accent-ink uppercase">
              <span className="h-px w-6 bg-gold" aria-hidden />
              {CATEGORY_HEADING[category]}
            </h2>
            <div className="admin-card overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16" />
                    <TableHead>Service</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead className="text-right">Price from</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((s) => (
                    <TableRow key={s.id} className="relative">
                      <TableCell>
                        <div className="relative size-10 overflow-hidden rounded-md bg-secondary">
                          {s.image && <Image src={s.image} alt="" fill sizes="40px" className="object-cover" />}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Link href={`/admin/services/${s.id}`} className="font-medium after:absolute after:inset-0 hover:underline">
                          {s.title.en || s.title.fr}
                        </Link>
                        {s.featured && (
                          <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-accent-ink">
                            <Star className="size-3 fill-current" aria-hidden /> Featured
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{s.provider ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.priceFromMinor === null || s.priceUnit === "on_request" ? "On request" : `${formatMad(s.priceFromMinor, { cents: false })} ${UNIT[s.priceUnit]}`}
                        {s.discountBps > 0 && s.priceUnit !== "on_request" && (
                          <span className="block text-xs font-semibold text-orange-800" data-testid="admin-service-discount">
                            −{formatPercent(s.discountBps)} LOCAGA discount
                          </span>
                        )}
                        <span className="block text-xs text-muted-foreground" data-testid="admin-service-margin">
                          {s.marginBps === null ? "Margin not set" : `${formatPercent(s.marginBps)} margin`}
                        </span>
                      </TableCell>
                      <TableCell>
                        <PublishBadge status={s.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        );
      })}
      {rows.length === 0 && <p className="rounded-2xl border border-dashed border-input bg-card p-8 text-center text-sm text-muted-foreground">No services yet.</p>}
    </div>
  );
}
