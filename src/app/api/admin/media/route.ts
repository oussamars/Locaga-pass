import { randomUUID } from "node:crypto";
import { MAX_UPLOAD_BYTES, MEDIA_BUCKET, sniffImage } from "@/lib/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AuthorizationError, requireRoleForAction } from "@/server/auth";

/**
 * Admin image upload → Supabase Storage (public "media" bucket).
 * - Admin only; files go to the admin's own organization folder.
 * - The real type is detected from the bytes (no SVG/HTML disguised as images).
 * - The browser already resizes photos (see ImageUpload); this is the hard limit.
 * Returns { url } — the public URL to store on a property or service.
 */
export async function POST(request: Request) {
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (error) {
    if (error instanceof AuthorizationError) return Response.json({ error: "unauthorized" }, { status: 401 });
    throw error;
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "missing_file" }, { status: 400 });
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "too_large" }, { status: 413 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return Response.json({ error: "unsupported_type" }, { status: 415 });

  const path = `${actor.organizationId}/${randomUUID()}.${kind.ext}`;
  const storage = createSupabaseAdminClient().storage.from(MEDIA_BUCKET);
  const { error } = await storage.upload(path, bytes, { contentType: kind.mime, cacheControl: "31536000", upsert: false });
  if (error) {
    console.error("[media] upload failed", error.message);
    return Response.json({ error: "upload_failed" }, { status: 502 });
  }
  return Response.json({ url: storage.getPublicUrl(path).data.publicUrl }, { status: 201 });
}
