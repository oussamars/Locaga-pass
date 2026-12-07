/**
 * Image upload rules (pure, unit-tested). The server trusts the file's BYTES, not the
 * browser-provided MIME type or file name.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // under Vercel's 4.5 MB request limit
export const MEDIA_BUCKET = "media";

export type ImageKind = { mime: "image/jpeg" | "image/png" | "image/webp" | "image/avif"; ext: "jpg" | "png" | "webp" | "avif" };

/** Detects the real image type from its first bytes ("magic numbers"). */
export function sniffImage(bytes: Uint8Array): ImageKind | null {
  const b = (i: number) => bytes[i] ?? -1;
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b(0) === 0x89 && ascii(1, 4) === "PNG") return { mime: "image/png", ext: "png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12))) return { mime: "image/avif", ext: "avif" };
  return null;
}

/** Public URL prefix of an organization's folder in the media bucket. */
export function orgMediaPrefix(supabaseUrl: string, organizationId: string): string {
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${MEDIA_BUCKET}/${organizationId}/`;
}

/**
 * Is this image reference allowed to be saved on a property/service of this org?
 * Either a bundled demo photo (/demo/…) or a file in the org's own bucket folder.
 * Blocks hot-linking arbitrary sites and another tenant's files.
 */
export function isAllowedImageRef(ref: string, supabaseUrl: string, organizationId: string): boolean {
  if (/^\/demo\/[A-Za-z0-9._-]+\.(jpe?g|png|webp|avif)$/.test(ref)) return true;
  const prefix = orgMediaPrefix(supabaseUrl, organizationId);
  return ref.startsWith(prefix) && /^[0-9a-f-]{36}\.(jpg|png|webp|avif)$/.test(ref.slice(prefix.length));
}
