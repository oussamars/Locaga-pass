import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";

/**
 * M1 mock only: shows /public/demo/<file> if it exists, otherwise a tinted placeholder
 * so the layout can be judged before the licensed photos are added.
 */
export function DemoPhoto({
  file,
  alt,
  className = "",
  priority = false,
  sizes = "100vw",
  position = "center",
}: {
  file: string;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  /** CSS object-position, e.g. "center 30%" to keep the subject in frame. */
  position?: string;
}) {
  const exists = existsSync(path.join(process.cwd(), "public", "demo", file));
  return (
    // Callers may position the photo absolutely (backgrounds); otherwise it must be relative for next/image `fill`.
    <div className={`${/\babsolute\b/.test(className) ? "" : "relative"} overflow-hidden bg-surface-2 ${className}`}>
      {exists ? (
        <Image
          src={`/demo/${file}`}
          alt={alt}
          fill
          priority={priority}
          sizes={sizes}
          className="object-cover"
          style={{ objectPosition: position }}
        />
      ) : (
        <span role="img" aria-label={alt} className="absolute inset-0 p-3 text-xs text-muted-foreground">
          photo: {file}
        </span>
      )}
    </div>
  );
}
