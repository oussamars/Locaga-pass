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
  sizes = "100vw",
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
        <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className="object-cover" style={{ objectPosition: position }} />
      )}
    </div>
  );
}
