import type { Metadata } from "next";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublishBadge } from "@/components/admin/catalog-badges";
import { LocalPlaceDelete } from "@/components/admin/local-place-delete";
import { LocalPlaceForm } from "@/components/admin/local-place-form";
import { getDb } from "@/db/client";
import { requireRole } from "@/server/auth";
import { getLocalPlaceForAdmin } from "@/server/local-places";

export const metadata: Metadata = { title: "Edit place" };

export default async function EditLocalPlacePage({ params, searchParams }: PageProps<"/admin/local-guide/[id]">) {
  const actor = await requireRole("admin");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const place = await getLocalPlaceForAdmin(getDb(), actor.organizationId, id);
  if (!place) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin/local-guide" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Local guide
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-4xl">{place.name}</h1>
        <PublishBadge status={place.status} />
        <a href={place.mapUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
          Check the map link <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
      {query.created === "1" && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm text-success">Place created.</p>}
      <LocalPlaceForm place={place} />
      <LocalPlaceDelete placeId={place.id} name={place.name} />
    </div>
  );
}
