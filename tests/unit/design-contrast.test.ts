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
    ["white hero text over white photo + overlay", "#ffffff", blend("#061c2b", HERO_OVERLAY_ALPHA, "#ffffff")],
  ],
};

describe.each(Object.entries(pairs))("theme %s meets WCAG AA", (_theme, list) => {
  it.each(list)("%s", (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(AA);
  });
});
