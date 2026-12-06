import { describe, expect, it } from "vitest";
import {
  CODE_ALPHABET,
  hashStayCode,
  newCouponCode,
  newPublicSlug,
  newRequestReference,
  newStayCode,
  normalizeCode,
} from "@/lib/codes";

describe("random codes", () => {
  it("have the documented formats", () => {
    expect(newPublicSlug()).toMatch(/^[2-9a-hjkmnp-z]{10}$/);
    expect(newRequestReference()).toMatch(/^REQ-[2-9A-HJKMNP-Z]{6}$/);
    expect(newCouponCode()).toMatch(/^LOC-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
    expect(newStayCode()).toMatch(/^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  });

  it("never use look-alike characters", () => {
    expect(CODE_ALPHABET).not.toMatch(/[01ILO]/);
  });

  it("are not repeated in practice", () => {
    const codes = new Set(Array.from({ length: 2000 }, newCouponCode));
    expect(codes.size).toBe(2000);
  });
});

describe("stay code hashing", () => {
  it("is insensitive to case, spaces and dashes", () => {
    const h = hashStayCode("K7P2-M9QX");
    expect(hashStayCode("k7p2 m9qx")).toBe(h);
    expect(hashStayCode("K7P2M9QX")).toBe(h);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });
  it("differs for different codes", () => {
    expect(hashStayCode("K7P2-M9QX")).not.toBe(hashStayCode("K7P2-M9QY"));
  });
  it("normalizes typed coupon codes", () => {
    expect(normalizeCode(" loc-7k2p—9xqm ")).toBe("LOC-7K2P-9XQM");
  });
});
