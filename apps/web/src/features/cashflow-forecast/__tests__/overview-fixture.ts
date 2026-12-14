import {
  CashflowForecastOverviewSchema,
  type CashflowForecastOverview,
  type CashflowForecastSnapshot
} from "@treasury-ops/shared";

export const FIXTURE_SNAPSHOT: CashflowForecastSnapshot = {
  id: "3fa85f64-5717-4562-b3fc-2c963f66beef",
  asOf: new Date("2026-08-16T00:00:00.000Z"),
  horizonDays: 30,
  modelVersion: 1,
  inputWatermark: {
    asOf: new Date("2026-08-16T00:00:00.000Z"),
    latestOccurredAt: new Date("2026-08-15T00:00:00.000Z"),
    latestUpdatedAt: new Date("2026-08-15T00:00:00.000Z"),
    rowCount: 60,
    digest: "a".repeat(64)
  },
  sufficiency: { status: "sufficient", observationCount: 365, minimumRequired: 35 },
  resources: {
    rowsScanned: 60,
    runtimeMs: 3,
    rowBudgetHit: false,
    timedOut: false,
    outcome: { status: "completed" }
  },
  model: "trailing_median",
  pointBalanceMinor: 12_500_00,
  range: {
    lowerMinor: 8_000_00,
    upperMinor: 15_000_00,
    observedCoverageBps: 8_500,
    label: "historical_range"
  },
  assumptions: {
    liquidBalanceMinor: 10_000_00,
    knownRecurringInflowMinor: 8_000_00,
    knownRecurringOutflowMinor: 3_000_00,
    creditCardBillsDueMinor: 1_500_00,
    excludedCreditCardPurchaseCount: 4,
    excludedTransferCount: 2,
    variableSpendExcludedRecurringCount: 3,
    asOfDeterministic: true
  },
  metrics: {
    evaluatedOriginCount: 8,
    maeMinor: 500_00,
    maseBps: null,
    baselineMaeMinor: null,
    residualCount: 8,
    observedCoverageBps: 8_500,
    eligibleForHorizon: true
  },
  shortfall: {
    hasPotentialShortfall: false,
    firstPotentialShortfallDate: null,
    conservativeBalanceMinor: 8_000_00,
    mode: "read_only"
  },
  computedAt: new Date("2026-08-16T01:00:00.000Z")
};

function isoDay(offset: number): string {
  return new Date(Date.UTC(2026, 7, 16 + offset)).toISOString().slice(0, 10);
}

export function readyOverview(
  overrides: Partial<Extract<CashflowForecastOverview, { status: "ready" }>> = {}
): CashflowForecastOverview {
  const path = Array.from({ length: 31 }, (_, day) => {
    const base = 10_000_00 - day * 33_00 + (day >= 4 ? 8_000_00 : 0) - (day >= 9 ? 3_000_00 : 0);
    return {
      date: isoDay(day),
      dayOffset: day,
      baseMinor: base,
      lowerMinor: base - day * 50_00,
      upperMinor: base + day * 50_00,
      scheduledNetMinor: day === 4 ? 8_000_00 : day === 9 ? -3_000_00 : 0
    };
  });
  return CashflowForecastOverviewSchema.parse({
    status: "ready",
    horizonDays: 30,
    horizons: [
      { horizonDays: 30, available: true, eligible: true },
      { horizonDays: 60, available: false, eligible: false },
      { horizonDays: 90, available: false, eligible: false }
    ],
    forecast: FIXTURE_SNAPSHOT,
    summary: {
      startingCashMinor: 10_000_00,
      projectedEndMinor: 12_500_00,
      netDeltaMinor: 2_500_00,
      scheduledInflowMinor: 8_000_00,
      scheduledOutflowMinor: 4_500_00,
      variableSpendMinor: 1_000_00,
      lowestBalance: {
        date: isoDay(3),
        dayOffset: 3,
        baseMinor: 9_901_00,
        lowerMinor: 9_751_00
      },
      firstNegativeDate: null,
      daysBelowZero: 0,
      scheduleDriftMinor: 0
    },
    path,
    events: [
      {
        date: isoDay(4),
        kind: "recurring_income",
        direction: "inflow",
        label: "Acme Payroll",
        amountMinor: 8_000_00,
        significant: true
      },
      {
        date: isoDay(9),
        kind: "recurring_expense",
        direction: "outflow",
        label: "Landlord",
        amountMinor: 3_000_00,
        significant: false
      },
      {
        date: isoDay(14),
        kind: "card_bill",
        direction: "outflow",
        label: "HDFC Regalia bill",
        amountMinor: 1_500_00,
        significant: false
      }
    ],
    history: [
      {
        asOf: new Date("2026-08-15T00:00:00.000Z"),
        pointBalanceMinor: 12_000_00,
        lowerMinor: 7_500_00,
        upperMinor: 14_000_00
      },
      {
        asOf: new Date("2026-08-16T00:00:00.000Z"),
        pointBalanceMinor: 12_500_00,
        lowerMinor: 8_000_00,
        upperMinor: 15_000_00
      }
    ],
    ...overrides
  });
}

export const PENDING_OVERVIEW: CashflowForecastOverview = {
  status: "pending",
  horizonDays: 30,
  horizons: [
    { horizonDays: 30, available: false, eligible: false },
    { horizonDays: 60, available: false, eligible: false },
    { horizonDays: 90, available: false, eligible: false }
  ]
};
