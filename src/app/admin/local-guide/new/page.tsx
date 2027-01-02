import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { LocalPlaceForm } from "@/components/admin/local-place-form";
import { requireRole } from "@/server/auth";

export const metadata: Metadata = { title: "New place" };

export default async function NewLocalPlacePage() {
  await requireRole("admin");
  return (
    <div className="space-y-6">
      <Link href="/admin/local-guide" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Local guide
      </Link>
      <div>
        <h1 className="font-display text-4xl">New place</h1>
        <p className="text-muted-foreground">Saved as a draft unless you choose “Published”.</p>
      </div>
      <LocalPlaceForm place={null} />
    </div>
  );
}
