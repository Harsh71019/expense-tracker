import { describe, expect, it } from "vitest";

import { readyOverview } from "../__tests__/overview-fixture";
import {
  filterEvents,
  forecastHealth,
  formatDay,
  groupEventsByDay,
  horizonOptionValue,
  isSnapshotStale,
  parseHorizon,
  snapshotAge
} from "./cashflow-view";

const ready = readyOverview();
if (ready.status !== "ready") throw new Error("fixture must be ready");

describe("parseHorizon", () => {
  it("accepts only 30/60/90 and defaults to 30", () => {
    expect(parseHorizon("60")).toBe(60);
    expect(parseHorizon(["90", "30"])).toBe(90);
    expect(parseHorizon("45")).toBe(30);
    expect(parseHorizon(undefined)).toBe(30);
    expect(horizonOptionValue(90)).toBe("90");
  });
});

describe("forecastHealth", () => {
  it("is healthy when both the path and its floor stay positive", () => {
    expect(forecastHealth(ready.summary)).toBe("healthy");
  });

  it("is watch when only the conservative floor dips below zero", () => {
    expect(
      forecastHealth({
        ...ready.summary,
        lowestBalance: { ...ready.summary.lowestBalance, lowerMinor: -1 }
      })
    ).toBe("watch");
  });

  it("is shortfall when the point estimate goes negative", () => {
    expect(forecastHealth({ ...ready.summary, firstNegativeDate: "2026-08-20" })).toBe("shortfall");
  });
});

describe("event helpers", () => {
  it("filters by direction and by card bills", () => {
    expect(filterEvents(ready.events, "all")).toHaveLength(3);
    expect(filterEvents(ready.events, "inflow").map((e) => e.label)).toEqual(["Acme Payroll"]);
    expect(filterEvents(ready.events, "outflow")).toHaveLength(2);
    expect(filterEvents(ready.events, "card_bill").map((e) => e.label)).toEqual([
      "HDFC Regalia bill"
    ]);
  });

  it("collapses same-day duplicates of one label into a counted row", () => {
    const first = ready.events[1];
    if (first === undefined) throw new Error("fixture needs events");
    const groups = groupEventsByDay([first, { ...first, amountMinor: 1_000_00 }, first]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.events).toEqual([
      expect.objectContaining({ label: "Landlord", count: 3, amountMinor: 7_000_00 })
    ]);
    expect(groups[0]?.netMinor).toBe(-7_000_00);
  });

  it("groups same-day events and nets them", () => {
    const sameDay = ready.events.map((event) => ({ ...event, date: "2026-08-20" }));
    const groups = groupEventsByDay(sameDay);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.netMinor).toBe(8_000_00 - 3_000_00 - 1_500_00);
  });
});

describe("time labels", () => {
  it("formats IST days and coarse snapshot ages", () => {
    expect(formatDay("2026-08-20")).toBe("20 Aug");
    const computed = new Date("2026-08-16T00:00:00.000Z");
    expect(snapshotAge(computed, new Date("2026-08-16T00:01:00.000Z"))).toBe("just now");
    expect(snapshotAge(computed, new Date("2026-08-16T00:30:00.000Z"))).toBe("30m ago");
    expect(snapshotAge(computed, new Date("2026-08-16T05:00:00.000Z"))).toBe("5h ago");
    expect(snapshotAge(computed, new Date("2026-08-19T00:00:00.000Z"))).toBe("3d ago");
    expect(isSnapshotStale(computed, new Date("2026-08-17T00:00:00.000Z"))).toBe(false);
    expect(isSnapshotStale(computed, new Date("2026-08-18T00:00:00.000Z"))).toBe(true);
  });
});
