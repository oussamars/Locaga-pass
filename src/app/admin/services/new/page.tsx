import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ServiceForm } from "@/components/admin/service-form";
import { requireRole } from "@/server/auth";
import { toServiceFormInitial } from "../../properties/form-initial";

export const metadata: Metadata = { title: "New service" };

export default async function NewServicePage() {
  await requireRole("admin");
  return (
    <div className="space-y-6">
      <Link href="/admin/services" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Services
      </Link>
      <div>
        <h1 className="font-display text-3xl">New service</h1>
        <p className="text-muted-foreground">Saved as a draft unless you choose “Published”.</p>
      </div>
      <ServiceForm serviceId={null} initial={toServiceFormInitial(null)} />
    </div>
  );
}
