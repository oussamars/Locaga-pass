import { describe, expect, it } from "vitest";
import { isAllowedImageRef, orgMediaPrefix, sniffImage } from "@/lib/media";

const bytes = (...xs: Array<number | string>) =>
  new Uint8Array(xs.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x])));

describe("sniffImage (real type from file bytes)", () => {
  it.each([
    ["JPEG", bytes(0xff, 0xd8, 0xff, 0xe0), "image/jpeg"],
    ["PNG", bytes(0x89, "PNG", 0x0d, 0x0a), "image/png"],
    ["WebP", bytes("RIFF", 0, 0, 0, 0, "WEBP"), "image/webp"],
    ["AVIF", bytes(0, 0, 0, 0x1c, "ftyp", "avif"), "image/avif"],
  ])("recognizes %s", (_n, input, mime) => {
    expect(sniffImage(input)?.mime).toBe(mime);
  });

  it.each([
    ["an SVG (can contain scripts)", bytes("<svg xmlns")],
    ["HTML renamed to .jpg", bytes("<!doctype html>")],
    ["a PDF", bytes("%PDF-1.7")],
    ["an empty file", bytes()],
  ])("rejects %s", (_n, input) => {
    expect(sniffImage(input)).toBeNull();
  });
});

describe("isAllowedImageRef", () => {
  const SUPA = "https://abc.supabase.co";
  const ORG = "11111111-1111-4111-8111-111111111111";
  const OTHER = "22222222-2222-4222-8222-222222222222";
  const file = "3f2c1a4e-0b7d-4c8e-9a1b-2c3d4e5f6a7b.webp";

  it("accepts bundled demo photos and the org's own uploads", () => {
    expect(isAllowedImageRef("/demo/car-suv.jpg", SUPA, ORG)).toBe(true);
    expect(isAllowedImageRef(orgMediaPrefix(SUPA, ORG) + file, SUPA, ORG)).toBe(true);
  });

  it.each([
    ["another tenant's file", orgMediaPrefix(SUPA, OTHER) + file],
    ["an external site", "https://evil.example.com/x.jpg"],
    ["path traversal", orgMediaPrefix(SUPA, ORG) + "../" + OTHER + "/" + file],
    ["a demo path traversal", "/demo/../../etc/passwd"],
    ["a javascript: URL", "javascript:alert(1)"],
    ["a non-image extension", orgMediaPrefix(SUPA, ORG) + "3f2c1a4e-0b7d-4c8e-9a1b-2c3d4e5f6a7b.svg"],
  ])("rejects %s", (_n, ref) => {
    expect(isAllowedImageRef(ref, SUPA, ORG)).toBe(false);
  });
});
