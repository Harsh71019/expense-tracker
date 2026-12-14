import {
  CashflowForecastOverviewSchema,
  type CashflowForecastSnapshot
} from "@treasury-ops/shared";
import { describe, expect, it } from "vitest";

import {
  buildCashflowOverview,
  scheduledCashEvents,
  scheduledTotals,
  type ForecastBillDue,
  type ForecastKnownStream,
  type ScheduledCashEvent
} from "../forecast-schedule.js";

// 2026-08-16 05:30 IST — IST calendar date and UTC date agree.
const AS_OF = new Date("2026-08-16T00:00:00.000Z");

function snapshot(overrides: Partial<CashflowForecastSnapshot> = {}): CashflowForecastSnapshot {
  return {
    id: "3fa85f64-5717-4562-b3fc-2c963f66beef",
    asOf: AS_OF,
    horizonDays: 30,
    modelVersion: 1,
    inputWatermark: {
      asOf: AS_OF,
      latestOccurredAt: AS_OF,
      latestUpdatedAt: AS_OF,
      rowCount: 60,
      digest: "a".repeat(64)
    },
    sufficiency: { status: "sufficient", observationCount: 60, minimumRequired: 35 },
    resources: {
      rowsScanned: 60,
      runtimeMs: 3,
      rowBudgetHit: false,
      timedOut: false,
      outcome: { status: "completed" }
    },
    model: "trailing_median",
    // liquid 10_000 + income 8_000 - outflow 3_000 - bills 1_500 - variable 1_000
    pointBalanceMinor: 12_500,
    range: {
      lowerMinor: 8_000,
      upperMinor: 15_000,
      observedCoverageBps: 8_500,
      label: "historical_range"
    },
    assumptions: {
      liquidBalanceMinor: 10_000,
      knownRecurringInflowMinor: 8_000,
      knownRecurringOutflowMinor: 3_000,
      creditCardBillsDueMinor: 1_500,
      excludedCreditCardPurchaseCount: 0,
      excludedTransferCount: 0,
      variableSpendExcludedRecurringCount: 0,
      asOfDeterministic: true
    },
    metrics: {
      evaluatedOriginCount: 8,
      maeMinor: 500,
      maseBps: null,
      baselineMaeMinor: null,
      residualCount: 8,
      observedCoverageBps: 8_500,
      eligibleForHorizon: true
    },
    shortfall: {
      hasPotentialShortfall: false,
      firstPotentialShortfallDate: null,
      conservativeBalanceMinor: 8_000,
      mode: "read_only"
    },
    computedAt: AS_OF,
    ...overrides
  };
}

const salary: ForecastKnownStream = {
  transactionType: "income",
  cadence: "monthly",
  amountMinor: 8_000,
  nextExpectedDate: "2026-08-20",
  label: "acme payroll"
};
const rent: ForecastKnownStream = {
  transactionType: "expense",
  cadence: "monthly",
  amountMinor: 3_000,
  nextExpectedDate: "2026-08-25",
  label: null
};
const bill: ForecastBillDue = {
  id: "bill-1",
  dueDate: new Date("2026-08-30T00:00:00.000Z"),
  amountDueMinor: 2_000,
  paidMinor: 500,
  label: "HDFC Regalia"
};

describe("scheduledCashEvents", () => {
  it("expands streams by cadence inside (asOf, asOf + horizon] and skips past occurrences", () => {
    const weekly: ForecastKnownStream = {
      transactionType: "expense",
      cadence: "weekly",
      amountMinor: 100,
      nextExpectedDate: "2026-08-09",
      label: "gym"
    };
    const events = scheduledCashEvents([weekly], [], AS_OF, 30);
    expect(events.map((event) => event.date)).toEqual([
      "2026-08-23",
      "2026-08-30",
      "2026-09-06",
      "2026-09-13"
    ]);
    // 2026-08-16 itself equals asOf, so it is not strictly after it.
    expect(events.every((event) => event.dueAt > AS_OF)).toBe(true);
  });

  it("labels streams and bills, falls back when unlabelled, and charges only the unpaid bill remainder", () => {
    const events = scheduledCashEvents([salary, rent], [bill], AS_OF, 30);
    expect(events).toEqual([
      expect.objectContaining({
        date: "2026-08-20",
        kind: "recurring_income",
        direction: "inflow",
        label: "Acme Payroll",
        amountMinor: 8_000
      }),
      expect.objectContaining({
        date: "2026-08-25",
        kind: "recurring_expense",
        direction: "outflow",
        label: "Recurring expense",
        amountMinor: 3_000
      }),
      expect.objectContaining({
        date: "2026-08-30",
        kind: "card_bill",
        direction: "outflow",
        label: "HDFC Regalia bill",
        amountMinor: 1_500
      })
    ]);
  });

  it("drops fully paid bills, bills outside the window, and streams without a next date", () => {
    const events = scheduledCashEvents(
      [{ ...rent, nextExpectedDate: null }],
      [
        { ...bill, paidMinor: 2_000 },
        { ...bill, id: "late", dueDate: new Date("2026-10-30T00:00:00.000Z") }
      ],
      AS_OF,
      30
    );
    expect(events).toEqual([]);
  });

  it("sums totals by kind exactly like the snapshot assumptions", () => {
    expect(scheduledTotals(scheduledCashEvents([salary, rent], [bill], AS_OF, 30))).toEqual({
      knownIncomeMinor: 8_000,
      knownOutflowMinor: 3_000,
      billsDueMinor: 1_500
    });
  });
});

describe("buildCashflowOverview", () => {
  const horizons = [
    { horizonDays: 30 as const, available: true, eligible: true },
    { horizonDays: 60 as const, available: false, eligible: false },
    { horizonDays: 90 as const, available: false, eligible: false }
  ];

  it("builds a schema-valid daily path whose end equals the snapshot point when the schedule is unchanged", () => {
    const events = scheduledCashEvents([salary, rent], [bill], AS_OF, 30);
    const overview = buildCashflowOverview({ snapshot: snapshot(), events, history: [], horizons });

    expect(CashflowForecastOverviewSchema.safeParse(overview).success).toBe(true);
    if (overview.status !== "ready") throw new Error("expected ready overview");
    expect(overview.path).toHaveLength(31);
    expect(overview.path[0]).toMatchObject({ date: "2026-08-16", dayOffset: 0, baseMinor: 10_000 });
    expect(overview.path.at(-1)?.baseMinor).toBe(12_500);
    expect(overview.path.at(-1)?.lowerMinor).toBe(8_000);
    expect(overview.path.at(-1)?.upperMinor).toBe(15_000);
    expect(overview.summary).toMatchObject({
      startingCashMinor: 10_000,
      projectedEndMinor: 12_500,
      netDeltaMinor: 2_500,
      scheduledInflowMinor: 8_000,
      scheduledOutflowMinor: 4_500,
      variableSpendMinor: 1_000,
      scheduleDriftMinor: 0,
      firstNegativeDate: null,
      daysBelowZero: 0
    });
    for (const point of overview.path) {
      expect(point.lowerMinor).toBeLessThanOrEqual(point.baseMinor);
      expect(point.upperMinor).toBeGreaterThanOrEqual(point.baseMinor);
    }
  });

  it("places scheduled flows on their IST day and finds the lowest point", () => {
    const events = scheduledCashEvents([salary, rent], [bill], AS_OF, 30);
    const overview = buildCashflowOverview({ snapshot: snapshot(), events, history: [], horizons });
    if (overview.status !== "ready") throw new Error("expected ready overview");
    const salaryDay = overview.path.find((point) => point.date === "2026-08-20");
    expect(salaryDay?.scheduledNetMinor).toBe(8_000);
    // Before salary lands, variable spend pulls the balance down from 10_000.
    expect(overview.summary.lowestBalance.date).toBe("2026-08-19");
    expect(overview.summary.lowestBalance.baseMinor).toBe(10_000 - Math.trunc((1_000 * 3) / 30));
  });

  it("reports schedule drift and reconciles the path end to point + drift", () => {
    const extraBill: ScheduledCashEvent = {
      dueAt: new Date("2026-08-28T00:00:00.000Z"),
      date: "2026-08-28",
      kind: "card_bill",
      direction: "outflow",
      label: "New bill",
      amountMinor: 2_000_000
    };
    const events = [...scheduledCashEvents([salary, rent], [bill], AS_OF, 30), extraBill];
    const overview = buildCashflowOverview({ snapshot: snapshot(), events, history: [], horizons });
    if (overview.status !== "ready") throw new Error("expected ready overview");
    expect(overview.summary.scheduleDriftMinor).toBe(-2_000_000);
    expect(overview.summary.projectedEndMinor).toBe(12_500 - 2_000_000);
    expect(overview.summary.firstNegativeDate).toBe("2026-08-28");
    expect(overview.summary.daysBelowZero).toBeGreaterThan(0);
    expect(overview.events.find((event) => event.label === "New bill")?.significant).toBe(true);
  });

  it("folds events whose IST date lies past the last path day into the final point", () => {
    const trailing: ScheduledCashEvent = {
      dueAt: new Date("2026-09-15T00:00:00.000Z"),
      date: "2026-09-16",
      kind: "recurring_income",
      direction: "inflow",
      label: "Late",
      amountMinor: 1_000
    };
    const overview = buildCashflowOverview({
      snapshot: snapshot({
        assumptions: { ...snapshot().assumptions, knownRecurringInflowMinor: 1_000 },
        pointBalanceMinor: 10_000 + 1_000 - 3_000 - 1_500 - 1_000
      }),
      events: [trailing],
      history: [],
      horizons
    });
    if (overview.status !== "ready") throw new Error("expected ready overview");
    expect(overview.path.at(-1)?.scheduledNetMinor).toBe(1_000);
    expect(overview.summary.scheduledInflowMinor).toBe(1_000);
  });
});
