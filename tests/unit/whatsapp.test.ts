import { describe, expect, it } from "vitest";
import { whatsappLink } from "@/lib/whatsapp";

describe("whatsappLink", () => {
  it("strips formatting and builds a wa.me link", () => {
    expect(whatsappLink("+212 665-663 351")).toBe("https://wa.me/212665663351");
  });

  it("URL-encodes the prefilled message", () => {
    expect(whatsappLink("+212665663351", "Bonjour, appartement Océan & co")).toBe(
      "https://wa.me/212665663351?text=Bonjour%2C%20appartement%20Oc%C3%A9an%20%26%20co",
    );
  });

  it("rejects numbers that are too short or too long", () => {
    expect(() => whatsappLink("12345")).toThrow();
    expect(() => whatsappLink("+1234567890123456")).toThrow();
  });
});
