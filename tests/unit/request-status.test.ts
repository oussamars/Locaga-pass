import { describe, expect, it } from "vitest";
import {
  REQUEST_STATUSES,
  allowedTransitions,
  assertTransition,
  canTransition,
  isTerminal,
  type RequestStatus,
} from "@/lib/request-status";

const valid: Array<[RequestStatus, RequestStatus]> = [
  ["new", "confirmed"],
  ["new", "rejected"],
  ["new", "cancelled"],
  ["confirmed", "completed"],
  ["confirmed", "cancelled"],
];

describe("request status machine", () => {
  it.each(valid)("allows %s → %s", (from, to) => {
    expect(canTransition(from, to)).toBe(true);
    expect(() => assertTransition(from, to)).not.toThrow();
  });

  it("rejects every transition not explicitly allowed", () => {
    for (const from of REQUEST_STATUSES) {
      for (const to of REQUEST_STATUSES) {
        const expected = valid.some(([f, t]) => f === from && t === to);
        expect(canTransition(from, to), `${from} → ${to}`).toBe(expected);
      }
    }
  });

  it("has terminal states with no way out", () => {
    for (const s of ["rejected", "cancelled", "completed"] as const) {
      expect(isTerminal(s)).toBe(true);
      expect(allowedTransitions(s)).toEqual([]);
    }
    expect(isTerminal("new")).toBe(false);
  });

  it("cannot complete a request that was never confirmed", () => {
    expect(() => assertTransition("new", "completed")).toThrow(/new → completed/);
  });
});
