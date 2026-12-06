import { describe, expect, it } from "vitest";
import { CODE_ALPHABET, newPublicSlug, newRequestReference, normalizeCode } from "@/lib/codes";

describe("random codes", () => {
  it("have the documented formats", () => {
    expect(newPublicSlug()).toMatch(/^[2-9a-hjkmnp-z]{10}$/);
    expect(newRequestReference()).toMatch(/^REQ-[2-9A-HJKMNP-Z]{6}$/);
  });

  it("never use look-alike characters", () => {
    expect(CODE_ALPHABET).not.toMatch(/[01ILO]/);
  });

  it("are not repeated in practice", () => {
    const slugs = new Set(Array.from({ length: 2000 }, newPublicSlug));
    expect(slugs.size).toBe(2000);
  });

  it("normalizes typed references", () => {
    expect(normalizeCode(" req—7k2p9x ")).toBe("REQ-7K2P9X");
  });
});
