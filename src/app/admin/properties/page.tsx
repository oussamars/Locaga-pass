import type { Metadata } from "next";
import { ExternalLink, Plus, Printer } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PublishBadge } from "@/components/admin/catalog-badges";
import { Button } from "@/components/ui/button";
import { getDb } from "@/db/client";
import { requireRole } from "@/server/auth";
import { listPropertiesForAdmin } from "@/server/catalog";

export const metadata: Metadata = { title: "Properties" };

export default async function PropertiesPage() {
  const actor = await requireRole("admin");
  const rows = await listPropertiesForAdmin(getDb(), actor.organizationId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Properties</h1>
          <p className="text-muted-foreground">Each property has its own guest page and QR code.</p>
        </div>
        <Button asChild>
          <Link href="/admin/properties/new">
            <Plus aria-hidden /> New property
          </Link>
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">No properties yet. Create the first one.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-xl border bg-card">
              <Link href={`/admin/properties/${p.id}`} className="group block">
                <div className="relative h-36 bg-secondary">
                  {p.coverImage && <Image src={p.coverImage} alt="" fill sizes="(max-width: 640px) 100vw, 400px" className="object-cover transition-transform group-hover:scale-[1.02]" />}
                  <span className="absolute top-2 left-2">
                    <PublishBadge status={p.status} />
                  </span>
                </div>
                <div className="p-4">
                  <h2 className="font-semibold group-hover:underline">{p.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {p.neighborhood} · {p.requests} request{p.requests === 1 ? "" : "s"}
                  </p>
                </div>
              </Link>
              <div className="flex gap-2 border-t px-4 py-2.5 text-sm">
                <a href={`/print/properties/${p.id}/card`} target="_blank" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
                  <Printer className="size-4" aria-hidden /> Welcome card
                </a>
                {p.status === "published" && (
                  <a href={`/p/${p.publicSlug}`} target="_blank" className="ml-auto inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
                    <ExternalLink className="size-4" aria-hidden /> Guest page
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
