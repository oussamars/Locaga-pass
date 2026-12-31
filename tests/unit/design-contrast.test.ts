import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/contrast";

/** Colour of an opaque overlay of `alpha` over a background (both #rrggbb). */
function blend(overlay: string, alpha: number, background: string): string {
  const c = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    "#" +
    [0, 1, 2]
      .map((i) => Math.round(alpha * c(overlay, i) + (1 - alpha) * c(background, i)).toString(16).padStart(2, "0"))
      .join("")
  );
}

// Hero text sits on a photo under --hero-overlay (#061c2b at 70% where the text is).
// Worst case = a pure white photo.
const HERO_OVERLAY_ALPHA = 0.7;

describe("contrastRatio", () => {
  it("matches known WCAG values", () => {
    expect(contrastRatio("#000", "#fff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#fff", "#fff")).toBeCloseTo(1, 5);
  });
  it("rejects invalid colours", () => {
    expect(() => contrastRatio("navy", "#fff")).toThrow();
  });
});

// Text/background pairs used by the design tokens in src/app/globals.css (approved "Coastal" theme).
// WCAG AA: 4.5:1 for normal text. Keep in sync when tokens change.
const AA = 4.5;
const pairs: Record<string, Array<[string, string, string]>> = {
  coastal: [
    ["ink on bg", "#0d2231", "#faf8f4"],
    ["muted on bg", "#5b6872", "#faf8f4"],
    ["muted on surface-2", "#5b6872", "#f3eee6"],
    ["accent-ink on white", "#7d5f33", "#ffffff"],
    ["on-primary on primary", "#ffffff", "#083652"],
    ["on-feature-cta on feature-cta", "#083652", "#dfcdae"],
    ["white on WhatsApp green", "#ffffff", "#1f7a4d"],
    ["on-sunset on sunset", "#ffffff", "#b4532c"],
    ["gold-2 link on navy card (healthcare, beauty)", "#c9a36b", "#083652"],
    ["rail-ink on navy card (healthcare, beauty)", "#c4d0d8", "#083652"],
    ["ink on info-soft (consultation notice)", "#0d2231", "#e4eff7"],
    ["info on info-soft (consultation notice)", "#0f4a72", "#e4eff7"],
    ["primary on white (active sub-filter)", "#083652", "#ffffff"],
    ["muted on white (sub-filter)", "#5b6872", "#ffffff"],
    ["white hero text over white photo + overlay", "#ffffff", blend("#061c2b", HERO_OVERLAY_ALPHA, "#ffffff")],
  ],
  admin: [
    ["info on info-soft (new)", "#0f4a72", "#e4eff7"],
    ["warning on warning-soft (confirmed, draft)", "#6e4f1f", "#f7eedd"],
    ["success on success-soft (completed, published)", "#1b6340", "#e3f2e9"],
    ["neutral on neutral-soft (rejected, cancelled)", "#4f5a63", "#efede9"],
    ["success text on white (delta up)", "#1b6340", "#ffffff"],
    ["destructive text on white (delta down)", "#b42318", "#ffffff"],
    ["rail-ink on rail (sidebar links)", "#c4d0d8", "#083652"],
    ["rail-ink on rail-deep (sidebar bottom)", "#c4d0d8", "#061c2b"],
    ["white on rail-active (white 10% over navy)", "#ffffff", blend("#ffffff", 0.1, "#083652")],
    ["deep on gold-2 (count pill)", "#061c2b", "#c9a36b"],
    ["muted on table header (sand-2 60% on white)", "#5b6872", blend("#f3eee6", 0.6, "#ffffff")],
    ["rail-ink on primary-hover gradient end", "#c4d0d8", "#0b4a70"],
    ["ink on info-soft (tile value)", "#0d2231", "#e4eff7"],
    ["ink on warning-soft (tile value)", "#0d2231", "#f7eedd"],
    ["ink on success-soft (tile value)", "#0d2231", "#e3f2e9"],
    ["deep on sand-tile (sales tile)", "#061c2b", "#efe1c4"],
    ["warning ink on sand-tile (sales tile label)", "#6e4f1f", "#efe1c4"],
    ["deep on sand (sales tile, gradient end)", "#061c2b", "#dfcdae"],
    ["white on info (tile icon)", "#ffffff", "#0f4a72"],
    ["white on warning (tile icon)", "#ffffff", "#6e4f1f"],
    ["white on success (tile icon)", "#ffffff", "#1b6340"],
    ["muted on sand band (page header)", "#5b6872", "#f3eee6"],
    ["gold-2 link on navy banner", "#c9a36b", "#083652"],
    ["rail-ink on navy table header", "#c4d0d8", "#083652"],
    ["destructive on destructive/10 (delta down pill)", "#b42318", blend("#b42318", 0.1, "#ffffff")],
    ["deep on sand-tile (money icon chip)", "#061c2b", "#efe1c4"],
    ["accent-ink on sunset/10 (discount note tag)", "#7d5f33", blend("#b4532c", 0.1, "#ffffff")],
    ["ink 80 % on white (service description)", blend("#0d2231", 0.8, "#ffffff"), "#ffffff"],
  ],
};

describe.each(Object.entries(pairs))("theme %s meets WCAG AA", (_theme, list) => {
  it.each(list)("%s", (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA);
  });
});
