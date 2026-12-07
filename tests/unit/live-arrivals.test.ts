import { describe, expect, it } from "vitest";
import { detectArrivals } from "@/lib/live-arrivals";

const t = (minute: number) => new Date(Date.UTC(2026, 11, 7, 10, minute)).toISOString();

describe("live admin arrivals", () => {
  it("treats everything as already seen on the tab's first render", () => {
    expect(detectArrivals(null, [t(5), t(3)])).toEqual({ arrived: 0, lastSeen: t(5) });
    expect(detectArrivals(null, [])).toEqual({ arrived: 0, lastSeen: "" });
  });

  it("counts requests created after the last one seen", () => {
    expect(detectArrivals(t(5), [t(9), t(7), t(5), t(3)])).toEqual({ arrived: 2, lastSeen: t(9) });
  });

  it("detects an arrival even when a colleague handled another request at the same time (count unchanged)", () => {
    // Before: new = [t(5), t(3)]. Then a guest sends t(8) and someone confirms t(3): still 2 "new".
    expect(detectArrivals(t(5), [t(8), t(5)])).toEqual({ arrived: 1, lastSeen: t(8) });
  });

  it("does not fire when requests are only handled (count goes down)", () => {
    expect(detectArrivals(t(5), [t(3)])).toEqual({ arrived: 0, lastSeen: t(5) });
    expect(detectArrivals(t(5), [])).toEqual({ arrived: 0, lastSeen: t(5) });
  });

  it("counts the first arrival on a tab that opened with an empty inbox", () => {
    expect(detectArrivals("", [t(1)])).toEqual({ arrived: 1, lastSeen: t(1) });
  });
});
