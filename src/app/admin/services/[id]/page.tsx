import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublishBadge } from "@/components/admin/catalog-badges";
import { ServiceForm } from "@/components/admin/service-form";
import { getDb } from "@/db/client";
import { requireRole } from "@/server/auth";
import { getServiceForAdmin } from "@/server/catalog";
import { toServiceFormInitial } from "../../properties/form-initial";

export const metadata: Metadata = { title: "Edit service" };

export default async function EditServicePage({ params, searchParams }: PageProps<"/admin/services/[id]">) {
  const actor = await requireRole("admin");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const service = await getServiceForAdmin(getDb(), actor.organizationId, id);
  if (!service) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin/services" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Services
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">{service.title.en || service.title.fr}</h1>
        <PublishBadge status={service.status} />
      </div>
      {query.created === "1" && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Service created.</p>}
      <ServiceForm serviceId={service.id} initial={toServiceFormInitial(service)} />
    </div>
  );
}
