import { describe, expect, it } from "vitest";
import { STAFF_HOME, authorize, safeNextPath, type Actor } from "@/lib/authz";

const admin: Actor = { userId: "u1", organizationId: "o1", role: "admin", displayName: "Admin" };

describe("authorize", () => {
  it("rejects anonymous users", () => {
    expect(authorize(null, ["admin"])).toBe("unauthenticated");
  });
  it("allows an admin on admin routes", () => {
    expect(authorize(admin, ["admin"])).toBe("ok");
  });
  it("forbids when the role isn't in the allowed list", () => {
    expect(authorize(admin, [])).toBe("forbidden");
  });
});

describe("post-login redirect (?next=)", () => {
  it.each([
    [null, STAFF_HOME],
    ["/admin/requests", "/admin/requests"],
    ["/p/k7m2q9xdpa", STAFF_HOME], // outside the staff area
    ["//evil.com", STAFF_HOME], // protocol-relative open redirect
    ["https://evil.com", STAFF_HOME],
    ["/\\evil.com", STAFF_HOME],
    ["/adminx", STAFF_HOME], // prefix trick
  ] as const)("next=%s → %s", (next, expected) => {
    expect(safeNextPath(next)).toBe(expected);
  });
});
