import { describe, expect, it } from "vitest";
import { authorize, homeFor, safeNextPath, type Actor } from "@/lib/authz";

const admin: Actor = { userId: "u1", organizationId: "o1", role: "admin", partnerId: null, displayName: "Admin" };
const partner: Actor = { userId: "u2", organizationId: "o1", role: "partner", partnerId: "p1", displayName: "Resto" };

describe("authorize", () => {
  it("rejects anonymous users", () => {
    expect(authorize(null, ["admin"])).toBe("unauthenticated");
  });
  it("allows the right role and forbids the wrong one", () => {
    expect(authorize(admin, ["admin"])).toBe("ok");
    expect(authorize(partner, ["admin"])).toBe("forbidden");
    expect(authorize(partner, ["partner"])).toBe("ok");
    expect(authorize(admin, ["partner"])).toBe("forbidden");
  });
  it("forbids a partner account that isn't linked to a partner", () => {
    expect(authorize({ ...partner, partnerId: null }, ["partner"])).toBe("forbidden");
  });
});

describe("post-login redirects", () => {
  it("sends each role to its home", () => {
    expect(homeFor("admin")).toBe("/admin");
    expect(homeFor("partner")).toBe("/partner");
  });
  it.each([
    [null, "admin", "/admin"],
    ["/admin/requests", "admin", "/admin/requests"],
    ["/partner", "admin", "/admin"], // admin can't be bounced into another area
    ["/admin", "partner", "/partner"], // partner can't be sent to admin
    ["//evil.com", "admin", "/admin"], // protocol-relative open redirect
    ["https://evil.com", "admin", "/admin"],
    ["/\\evil.com", "admin", "/admin"],
    ["/adminx", "admin", "/admin"], // prefix trick
  ] as const)("next=%s for %s → %s", (next, role, expected) => {
    expect(safeNextPath(next, role)).toBe(expected);
  });
});
