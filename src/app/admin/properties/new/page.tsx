import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { PropertyForm } from "@/components/admin/property-form";
import { requireRole } from "@/server/auth";
import { toPropertyFormInitial } from "../form-initial";

export const metadata: Metadata = { title: "New property" };

export default async function NewPropertyPage() {
  await requireRole("admin");
  return (
    <div className="space-y-6">
      <Link href="/admin/properties" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Properties
      </Link>
      <div>
        <h1 className="font-display text-4xl">New property</h1>
        <p className="text-muted-foreground">It starts as a draft. Publish it when the guest page is ready; the QR code is created immediately and never changes.</p>
      </div>
      <PropertyForm propertyId={null} initial={toPropertyFormInitial(null)} />
    </div>
  );
}
