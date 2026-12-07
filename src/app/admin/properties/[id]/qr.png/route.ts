import { getDb } from "@/db/client";
import { guestPageUrl, qrPng } from "@/lib/qr";
import { AuthorizationError, requireRoleForAction } from "@/server/auth";
import { getPropertyForAdmin } from "@/server/catalog";

/** High-resolution QR code PNG for a property (admin only, own organization). */
export async function GET(_request: Request, { params }: RouteContext<"/admin/properties/[id]/qr.png">) {
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (error) {
    if (error instanceof AuthorizationError) return new Response("Unauthorized", { status: 401 });
    throw error;
  }
  const { id } = await params;
  const property = await getPropertyForAdmin(getDb(), actor.organizationId, id);
  if (!property) return new Response("Not found", { status: 404 });

  const png = await qrPng(guestPageUrl(process.env.NEXT_PUBLIC_APP_URL ?? "", property.publicSlug));
  const fileName = `qr-${property.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
