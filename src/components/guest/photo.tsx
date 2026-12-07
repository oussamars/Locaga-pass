import Image from "next/image";

/**
 * Responsive photo with a tinted placeholder when no image is set.
 * Pass "absolute inset-0" in className to use it as a background layer.
 */
export function Photo({
  src,
  alt,
  className = "",
  priority = false,
  sizes = "(max-width: 448px) 100vw, 448px", // guest pages are a max-w-md (448px) column
  position = "center",
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  /** CSS object-position, e.g. "center 60%" to keep the subject in frame. */
  position?: string;
}) {
  // Absolute (background) photos must not also get `relative`, or they collapse to 0 height.
  const positioning = /\babsolute\b/.test(className) ? "" : "relative";
  return (
    <div className={`${positioning} overflow-hidden bg-gradient-to-br from-surface-2 to-line ${className}`}>
      {src && (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          // Next 16: `priority` is deprecated. For the above-the-fold (LCP) photo, load eagerly
          // at high fetch priority (React also preloads eager images during SSR).
          {...(priority ? { loading: "eager" as const, fetchPriority: "high" as const } : {})}
          className="object-cover"
          style={{ objectPosition: position }}
        />
      )}
    </div>
  );
}
