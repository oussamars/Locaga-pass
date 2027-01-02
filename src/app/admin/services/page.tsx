import type { Metadata } from "next";
import { Plus } from "lucide-react";
import Link from "next/link";
import { ServiceListTable } from "@/components/admin/service-list-table";
import { ServiceListToolbar } from "@/components/admin/service-list-toolbar";
import { Button } from "@/components/ui/button";
import { getDb } from "@/db/client";
import { filterServices, NO_FILTERS, parseServiceFilters, serviceListHref } from "@/lib/service-filters";
import { requireRole } from "@/server/auth";
import { listServicesForAdmin } from "@/server/catalog";

export const metadata: Metadata = { title: "Services" };

const services = (n: number) => `${n} ${n === 1 ? "service" : "services"}`;

export default async function ServicesPage({ searchParams }: PageProps<"/admin/services">) {
  const actor = await requireRole("admin");
  const filters = parseServiceFilters(await searchParams);
  const all = await listServicesForAdmin(getDb(), actor.organizationId);
  const shown = filterServices(all, filters);
  const resetHref = serviceListHref(NO_FILTERS);
  const filtered = serviceListHref(filters) !== resetHref;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Services</h1>
          <p className="text-muted-foreground">Guests only see published services. Hiding one doesn&apos;t change the requests already sent for it.</p>
        </div>
        <Button asChild>
          <Link href="/admin/services/new">
            <Plus aria-hidden /> New service
          </Link>
        </Button>
      </div>

      {all.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-input bg-card p-8 text-center text-sm text-muted-foreground">No services yet.</p>
      ) : (
        <div className="space-y-3">
          <ServiceListToolbar filters={filters} />
          <div className="flex min-h-6 items-center gap-3 text-sm text-muted-foreground">
            <p role="status" data-testid="service-count">
              {filtered ? `${shown.length} of ${services(all.length)}` : services(all.length)}
            </p>
            {filtered && shown.length > 0 && (
              <Link href={resetHref} className="font-medium text-accent-ink underline">
                Reset filters
              </Link>
            )}
          </div>
          {shown.length > 0 ? (
            <ServiceListTable services={shown} />
          ) : (
            <div className="rounded-2xl border border-dashed border-input bg-card p-8 text-center text-sm text-muted-foreground">
              <p>No service matches these filters.</p>
              <Link href={resetHref} className="mt-2 inline-block font-medium text-accent-ink underline">
                Reset filters
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
