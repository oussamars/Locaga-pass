/**
 * LOCAGA logo — RECREATED FOR THE DEMO from the white logo on locaga.com.
 * Replace with the official vector file when LOCAGA provides it (see DESIGN.md).
 *
 * The icon is a single-colour SVG (currentColor): a sun disc behind two buildings.
 * A mask cuts the window openings and the gaps that separate the buildings from the sun,
 * so it works on any background without a second colour.
 */
import { useId } from "react";

type IconProps = { className?: string; title?: string };

export function LocagaIcon({ className, title = "LOCAGA" }: IconProps) {
  // useId may contain characters that are invalid inside url(#…), so keep only safe ones.
  const maskId = `locaga-mask-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={title}
      fill="currentColor"
    >
      <defs>
        <mask id={maskId}>
          <rect width="100" height="100" fill="white" />
          {/* gaps around the buildings (separate them from the sun) */}
          <path
            d="M14 92V8h20l8 6v24h6v-2h22l6 6v50z"
            fill="none"
            stroke="black"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d="M44 92V40h26l6 6v46" fill="none" stroke="black" strokeWidth="4" />
          {/* tall tower: window grid (left) + horizontal slats (right) */}
          {[16, 23, 30].map((y) =>
            [19, 25].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="3.5" height="3.5" fill="black" />),
          )}
          {[16, 21, 26, 31, 36].map((y) => (
            <rect key={`s-${y}`} x="31" y={y} width="6" height="1.8" fill="black" />
          ))}
          {/* front building: windows */}
          {[50, 58, 66, 74].map((y) =>
            [50, 57, 64].map((x) => <rect key={`f-${x}-${y}`} x={x} y={y} width="3.5" height="3.5" fill="black" />),
          )}
          {/* door */}
          <rect x="58" y="84" width="7" height="8" fill="black" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        {/* sun disc behind the buildings */}
        <circle cx="58" cy="38" r="30" />
        {/* tall tower with stepped top */}
        <path d="M14 92V8h20l8 6v78z" />
        {/* lower-left annex */}
        <rect x="14" y="60" width="10" height="32" />
        {/* front building */}
        <path d="M44 92V40h26l6 6v46z" />
      </g>
    </svg>
  );
}

type LogoProps = {
  className?: string;
  /** "full" shows the subtitle; "compact" is icon + wordmark only (headers). */
  variant?: "full" | "compact";
};

export function LocagaLogo({ className, variant = "compact" }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <LocagaIcon className="h-8 w-8 shrink-0" />
      <span className="flex flex-col leading-none">
        <span className="font-sans text-lg font-semibold tracking-[0.18em]">LOCAGA</span>
        {variant === "full" && (
          <span className="mt-1 text-[0.6rem] tracking-[0.14em] uppercase opacity-80">
            Conciergerie · Immobilier
          </span>
        )}
      </span>
    </span>
  );
}
