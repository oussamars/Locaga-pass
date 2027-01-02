import type { Metadata } from "next";
import { Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { PublishBadge } from "@/components/admin/catalog-badges";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDb } from "@/db/client";
import { LOCAL_PLACE_CATEGORIES, LOCAL_PLACE_CATEGORY_LABEL } from "@/lib/local-places";
import { requireRole } from "@/server/auth";
import { listLocalPlacesForAdmin } from "@/server/local-places";

export const metadata: Metadata = { title: "Local guide" };

export default async function LocalGuidePage({ searchParams }: PageProps<"/admin/local-guide">) {
  const actor = await requireRole("admin");
  const [rows, query] = await Promise.all([listLocalPlacesForAdmin(getDb(), actor.organizationId), searchParams]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Local guide</h1>
          <p className="text-muted-foreground">LOCAGA’s favourite places, shown to guests of every published property.</p>
        </div>
        <Button asChild>
          <Link href="/admin/local-guide/new">
            <Plus aria-hidden /> New place
          </Link>
        </Button>
      </div>

      {query.deleted === "1" && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm text-success">Place deleted.</p>}

      {LOCAL_PLACE_CATEGORIES.map((category) => {
        const items = rows.filter((r) => r.category === category);
        if (items.length === 0) return null;
        return (
          <section key={category} aria-labelledby={`places-${category}`} className="space-y-3">
            <h2 id={`places-${category}`} className="flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-accent-ink uppercase">
              <span className="h-px w-6 bg-gold" aria-hidden />
              {LOCAL_PLACE_CATEGORY_LABEL[category]}
            </h2>
            <div className="admin-card overflow-hidden">
              {/* Fixed widths keep the columns aligned from one category to the next. */}
              <Table className="min-w-[34rem] table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead>Place</TableHead>
                    <TableHead className="w-[28%]">Area</TableHead>
                    <TableHead className="w-20 text-right">Order</TableHead>
                    <TableHead className="w-32">Status</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((p) => (
                    <TableRow key={p.id} className="relative">
                      <TableCell className="whitespace-normal">
                        <Link href={`/admin/local-guide/${p.id}`} className="font-medium after:absolute after:inset-0 hover:underline">
                          {p.name}
                        </Link>
                      </TableCell>
                      <TableCell className="whitespace-normal text-muted-foreground">{p.area ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.sortOrder}</TableCell>
                      <TableCell>
                        <PublishBadge status={p.status} />
                      </TableCell>
                      <TableCell>
                        {/* Decorative: the whole row is the edit link. */}
                        <Pencil className="size-4 text-muted-foreground" aria-hidden />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        );
      })}
      {rows.length === 0 && (
        <p className="rounded-2xl border border-dashed border-input bg-card p-8 text-center text-sm text-muted-foreground">
          No places yet. Guests see the local guide once one place is published.
        </p>
      )}
    </div>
  );
}
