"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

const MAX_EDGE = 2000; // px — plenty for full-width phone screens at 3× density
const QUALITY = 0.85;

/** Downscales a photo in the browser (phone photos are often 3–8 MB) and re-encodes it as WebP. */
async function resize(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/webp", QUALITY));
}

const ERRORS: Record<string, string> = {
  too_large: "The image is too large (max 4 MB after resizing).",
  unsupported_type: "Only JPG, PNG, WebP or AVIF photos are accepted.",
  unauthorized: "Your session expired. Sign in again.",
};

/**
 * Image field for admin forms. Uploads immediately and stores the resulting URL(s) in
 * hidden inputs named `name`, so the surrounding form submits plain URLs. The server
 * re-validates every URL (must be this organization's bucket folder or /demo/).
 */
export function ImageUpload({ name, label, initial, multiple = false, max = 6 }: { name: string; label: string; initial: string[]; multiple?: boolean; max?: number }) {
  const [urls, setUrls] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const limit = multiple ? max : 1;

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, limit - (multiple ? urls.length : 0))) {
        const body = new FormData();
        body.append("file", await resize(file), "photo.webp");
        const res = await fetch("/api/admin/media", { method: "POST", body });
        const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!res.ok || !json.url) throw new Error(ERRORS[json.error ?? ""] ?? "Upload failed. Try another photo.");
        uploaded.push(json.url);
      }
      setUrls((prev) => (multiple ? [...prev, ...uploaded].slice(0, limit) : uploaded.slice(0, 1)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <div className="flex flex-wrap gap-3">
        {urls.map((url, i) => (
          <div key={url} className="relative size-32 overflow-hidden rounded-xl bg-secondary shadow-[0_8px_20px_-12px_rgb(8_54_82/0.5)] ring-1 ring-black/5">
            <Image src={url} alt="" fill sizes="112px" className="object-cover" />
            <input type="hidden" name={name} value={url} />
            <button
              type="button"
              onClick={() => setUrls((prev) => prev.filter((_, j) => j !== i))}
              className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-deep/70 text-white backdrop-blur hover:bg-deep"
              aria-label="Remove photo"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
        {urls.length < limit && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="grid size-32 place-items-center rounded-xl border-2 border-dashed border-gold/50 bg-surface-2/50 text-sm font-medium text-accent-ink transition-colors hover:border-gold hover:bg-surface-2 disabled:opacity-60"
          >
            <span className="flex flex-col items-center gap-1">
              {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
              {busy ? "Uploading…" : urls.length && !multiple ? "Replace" : "Add photo"}
            </span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={multiple} className="sr-only" tabIndex={-1} onChange={(e) => onFiles(e.target.files)} aria-label={label} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
