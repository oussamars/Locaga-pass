import { describe, expect, it } from "vitest";
import { escapeWifiValue, guestPageUrl, qrPng, qrSvg, wifiPayload } from "@/lib/qr";

describe("guestPageUrl", () => {
  it("joins the app URL and slug without double slashes", () => {
    expect(guestPageUrl("https://locaga-pass.vercel.app/", "k7m2q9xdpa")).toBe("https://locaga-pass.vercel.app/p/k7m2q9xdpa");
  });
});

describe("Wi-Fi QR payload", () => {
  it("uses the standard WIFI: format", () => {
    expect(wifiPayload("LOCAGA-Ocean-5G", "soleil-agadir-2026")).toBe("WIFI:T:WPA;S:LOCAGA-Ocean-5G;P:soleil-agadir-2026;;");
  });
  it("escapes special characters so phones parse the password correctly", () => {
    expect(escapeWifiValue('a;b,c:d"e\\f')).toBe('a\\;b\\,c\\:d\\"e\\\\f');
    expect(wifiPayload("Riad;Sud", "p:a;ss")).toBe("WIFI:T:WPA;S:Riad\\;Sud;P:p\\:a\\;ss;;");
  });
});

describe("QR rendering", () => {
  it("renders an SVG and a PNG", async () => {
    expect(await qrSvg("https://locaga-pass.vercel.app/p/k7m2q9xdpa")).toMatch(/^<svg[\s\S]*<\/svg>\s*$/);
    const png = await qrPng("hello");
    expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]); // PNG signature
  });
});
