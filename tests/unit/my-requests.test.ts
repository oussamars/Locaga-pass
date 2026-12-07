import { describe, expect, it } from "vitest";
import { CODE_ALPHABET } from "@/lib/codes";
import { addToMyRequests, isRequestReference, MY_REQUESTS_MAX, myRequestsCookiePath, parseMyRequests } from "@/lib/my-requests";

/** Distinct valid references: REQ-AAAA + two symbols of the code alphabet. */
const ref = (n: number) => `REQ-AAAA${CODE_ALPHABET[Math.floor(n / CODE_ALPHABET.length)]}${CODE_ALPHABET[n % CODE_ALPHABET.length]}`;

describe("my requests cookie", () => {
  it("accepts only well-formed references", () => {
    expect(isRequestReference("REQ-7K2P9X")).toBe(true);
    for (const bad of ["REQ-7K2P9", "REQ-7K2P9XX", "req-7k2p9x", "REQ-0K2P9X", "REQ-IK2P9X", "7K2P9X", ""]) {
      expect(isRequestReference(bad), bad).toBe(false);
    }
  });

  it("parses, normalises, de-duplicates and drops anything malformed", () => {
    expect(parseMyRequests(undefined)).toEqual([]);
    expect(parseMyRequests("")).toEqual([]);
    expect(parseMyRequests("REQ-7K2P9X.req-7k2p9x.<script>.REQ-AAAAAA..REQ-12")).toEqual(["REQ-7K2P9X", "REQ-AAAAAA"]);
  });

  it("adds new references first and moves a known one back to the top", () => {
    let value = addToMyRequests(undefined, "REQ-AAAAAA");
    value = addToMyRequests(value, "REQ-BBBBBB");
    expect(parseMyRequests(value)).toEqual(["REQ-BBBBBB", "REQ-AAAAAA"]);
    value = addToMyRequests(value, "req-aaaaaa");
    expect(parseMyRequests(value)).toEqual(["REQ-AAAAAA", "REQ-BBBBBB"]);
  });

  it(`keeps at most ${MY_REQUESTS_MAX} references (cookie size stays small)`, () => {
    let value: string | undefined;
    for (let i = 0; i < MY_REQUESTS_MAX + 5; i++) value = addToMyRequests(value, ref(i));
    const refs = parseMyRequests(value);
    expect(refs).toHaveLength(MY_REQUESTS_MAX);
    expect(refs[0]).toBe(ref(MY_REQUESTS_MAX + 4)); // newest kept
    expect(value!.length).toBeLessThan(400);
  });

  it("refuses to store a malformed reference", () => {
    expect(() => addToMyRequests(undefined, "DROP TABLE")).toThrow();
  });

  it("scopes the cookie to the property's guest pages", () => {
    expect(myRequestsCookiePath("k7m2q9xdpa")).toBe("/p/k7m2q9xdpa");
  });
});
