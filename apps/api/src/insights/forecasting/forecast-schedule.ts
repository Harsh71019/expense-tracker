import type {
  CashflowForecastEvent,
  CashflowForecastHistoryPoint,
  CashflowForecastHorizon,
  CashflowForecastHorizonStatus,
  CashflowForecastOverview,
  CashflowForecastPathPoint,
  CashflowForecastSnapshot
} from "@treasury-ops/shared";

import { safeIntegerFromBigInt } from "../../common/statistics/index.js";
import { toISTCalendarDate } from "../../common/time/ist.js";

const DAY_MS = 86_400_000;
const MAX_OCCURRENCES_PER_STREAM = 20;
const MAX_LABEL_LENGTH = 120;
/** Events at or above 10% of starting cash (floored at ₹1,00,000) are marked significant. */
const SIGNIFICANT_FLOOR_MINOR = 10_000_000;

export interface ForecastKnownStream {
  readonly transactionType: "expense" | "income";
  readonly cadence: "weekly" | "biweekly" | "semimonthly" | "monthly" | "quarterly" | "annual";
  readonly amountMinor: number;
  readonly nextExpectedDate: string | null;
  readonly label: string | null;
}

export interface ForecastBillDue {
  readonly id: string;
  readonly dueDate: Date;
  readonly amountDueMinor: number;
  readonly paidMinor: number;
  readonly label: string | null;
}

export interface ScheduledCashEvent {
  readonly dueAt: Date;
  readonly date: string;
  readonly kind: CashflowForecastEvent["kind"];
  readonly direction: CashflowForecastEvent["direction"];
  readonly label: string;
  readonly amountMinor: number;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function cadenceDays(cadence: ForecastKnownStream["cadence"]): number {
  return { weekly: 7, biweekly: 14, semimonthly: 15, monthly: 30, quarterly: 91, annual: 365 }[
    cadence
  ];
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function boundedLabel(value: string | null, fallback: string): string {
  const trimmed = value === null ? "" : value.trim();
  const label = trimmed.length === 0 ? fallback : trimmed;
  return label.slice(0, MAX_LABEL_LENGTH);
}

function sumMinor(values: readonly number[], label: string): number {
  return safeIntegerFromBigInt(
    values.reduce((sum, value) => sum + BigInt(value), 0n),
    label
  );
}

/**
 * Expands known recurring streams and unpaid card bills into dated events in
 * `(asOf, asOf + horizonDays]`. This is the single definition of "scheduled
 * cash flow" shared by the worker snapshot and the read-time overview.
 */
export function scheduledCashEvents(
  streams: readonly ForecastKnownStream[],
  bills: readonly ForecastBillDue[],
  asOf: Date,
  horizonDays: CashflowForecastHorizon
): readonly ScheduledCashEvent[] {
  const end = addDays(asOf, horizonDays);
  const events: ScheduledCashEvent[] = [];
  for (const stream of streams) {
    if (stream.nextExpectedDate === null || stream.amountMinor <= 0) continue;
    const income = stream.transactionType === "income";
    let due = new Date(`${stream.nextExpectedDate}T00:00:00.000Z`);
    for (
      let count = 0;
      due <= end && count < MAX_OCCURRENCES_PER_STREAM;
      count += 1, due = addDays(due, cadenceDays(stream.cadence))
    ) {
      if (due <= asOf) continue;
      events.push({
        dueAt: due,
        date: due.toISOString().slice(0, 10),
        kind: income ? "recurring_income" : "recurring_expense",
        direction: income ? "inflow" : "outflow",
        // Counterparty keys are normalized lower-case tokens; present them title-cased.
        label: boundedLabel(
          stream.label === null ? null : titleCase(stream.label),
          income ? "Recurring income" : "Recurring expense"
        ),
        amountMinor: stream.amountMinor
      });
    }
  }
  for (const bill of bills) {
    if (bill.dueDate <= asOf || bill.dueDate > end) continue;
    const remaining = bill.amountDueMinor - bill.paidMinor;
    if (remaining <= 0) continue;
    events.push({
      dueAt: bill.dueDate,
      date: toISTCalendarDate(bill.dueDate),
      kind: "card_bill",
      direction: "outflow",
      label: boundedLabel(bill.label === null ? null : `${bill.label} bill`, "Credit card bill"),
      amountMinor: remaining
    });
  }
  return events.sort(
    (a, b) =>
      a.dueAt.getTime() - b.dueAt.getTime() ||
      b.amountMinor - a.amountMinor ||
      a.label.localeCompare(b.label)
  );
}

export interface ScheduledTotals {
  readonly knownIncomeMinor: number;
  readonly knownOutflowMinor: number;
  readonly billsDueMinor: number;
}

export function scheduledTotals(events: readonly ScheduledCashEvent[]): ScheduledTotals {
  return {
    knownIncomeMinor: sumMinor(
      events.filter((event) => event.kind === "recurring_income").map((e) => e.amountMinor),
      "known recurring forecast inflow"
    ),
    knownOutflowMinor: sumMinor(
      events.filter((event) => event.kind === "recurring_expense").map((e) => e.amountMinor),
      "known recurring forecast outflow"
    ),
    billsDueMinor: sumMinor(
      events.filter((event) => event.kind === "card_bill").map((e) => e.amountMinor),
      "credit-card bills due"
    )
  };
}

/** Linear share of `total` after `day` of `horizon` days, truncated toward zero. */
function prorate(total: number, day: number, horizon: number): number {
  return safeIntegerFromBigInt(
    (BigInt(total) * BigInt(day)) / BigInt(horizon),
    "prorated variable spend"
  );
}

export interface BuildOverviewInput {
  readonly snapshot: CashflowForecastSnapshot;
  readonly events: readonly ScheduledCashEvent[];
  readonly history: readonly CashflowForecastHistoryPoint[];
  readonly horizons: readonly CashflowForecastHorizonStatus[];
}

/**
 * Pure read-time projection. Starts from the snapshot's liquid balance, lays
 * the live scheduled events onto IST calendar days, and spreads the snapshot's
 * variable-spend point and calibrated range linearly across the window.
 */
export function buildCashflowOverview(input: BuildOverviewInput): CashflowForecastOverview {
  const { snapshot, events } = input;
  const horizon = snapshot.horizonDays;
  const liquid = snapshot.assumptions.liquidBalanceMinor;
  const snapshotKnownNet = sumMinor(
    [
      snapshot.assumptions.knownRecurringInflowMinor,
      -snapshot.assumptions.knownRecurringOutflowMinor,
      -snapshot.assumptions.creditCardBillsDueMinor
    ],
    "snapshot scheduled net"
  );
  const beforeVariable = sumMinor([liquid, snapshotKnownNet], "pre-variable balance");
  const variableBase = sumMinor(
    [beforeVariable, -snapshot.pointBalanceMinor],
    "variable spend point"
  );
  const variableWorst = sumMinor(
    [beforeVariable, -snapshot.range.lowerMinor],
    "variable spend worst"
  );
  const variableBest = sumMinor(
    [beforeVariable, -snapshot.range.upperMinor],
    "variable spend best"
  );

  const inflows = events.filter((event) => event.direction === "inflow");
  const outflows = events.filter((event) => event.direction === "outflow");
  const scheduledInflow = sumMinor(
    inflows.map((event) => event.amountMinor),
    "scheduled inflow"
  );
  const scheduledOutflow = sumMinor(
    outflows.map((event) => event.amountMinor),
    "scheduled outflow"
  );
  const liveKnownNet = sumMinor([scheduledInflow, -scheduledOutflow], "live scheduled net");

  const netByDate = new Map<string, number>();
  for (const event of events) {
    const signed = event.direction === "inflow" ? event.amountMinor : -event.amountMinor;
    netByDate.set(event.date, sumMinor([netByDate.get(event.date) ?? 0, signed], "daily net"));
  }

  const path: CashflowForecastPathPoint[] = [];
  let scheduledCumulative = 0;
  for (let day = 0; day <= horizon; day += 1) {
    const date = toISTCalendarDate(addDays(snapshot.asOf, day));
    const scheduledNet = netByDate.get(date) ?? 0;
    netByDate.delete(date);
    scheduledCumulative = sumMinor([scheduledCumulative, scheduledNet], "scheduled cumulative");
    const anchor = sumMinor([liquid, scheduledCumulative], "path anchor");
    const base = sumMinor([anchor, -prorate(variableBase, day, horizon)], "path base");
    const worst = sumMinor([anchor, -prorate(variableWorst, day, horizon)], "path worst");
    const best = sumMinor([anchor, -prorate(variableBest, day, horizon)], "path best");
    path.push({
      date,
      dayOffset: day,
      baseMinor: base,
      lowerMinor: Math.min(base, worst, best),
      upperMinor: Math.max(base, worst, best),
      scheduledNetMinor: scheduledNet
    });
  }
  // Any event whose IST date falls past the last path day still belongs to the
  // window (UTC-midnight stream dates can straddle the IST boundary): fold it
  // into the final point so the path end always reconciles with the totals.
  const remainder = sumMinor([...netByDate.values()], "trailing scheduled net");
  const last = path.at(-1);
  if (last !== undefined && remainder !== 0) {
    path[path.length - 1] = {
      ...last,
      baseMinor: sumMinor([last.baseMinor, remainder], "path base tail"),
      lowerMinor: sumMinor([last.lowerMinor, remainder], "path lower tail"),
      upperMinor: sumMinor([last.upperMinor, remainder], "path upper tail"),
      scheduledNetMinor: sumMinor([last.scheduledNetMinor, remainder], "path net tail")
    };
  }

  let lowest = path[0];
  let firstNegativeDate: string | null = null;
  let daysBelowZero = 0;
  for (const point of path) {
    if (lowest === undefined || point.baseMinor < lowest.baseMinor) lowest = point;
    if (point.baseMinor < 0) {
      daysBelowZero += 1;
      firstNegativeDate ??= point.date;
    }
  }
  if (lowest === undefined) throw new RangeError("Forecast path must contain at least one day.");
  const projectedEnd = path.at(-1)?.baseMinor ?? liquid;

  const significantThreshold = Math.max(Math.abs(liquid), SIGNIFICANT_FLOOR_MINOR);
  return {
    status: "ready",
    horizonDays: horizon,
    horizons: input.horizons,
    forecast: snapshot,
    summary: {
      startingCashMinor: liquid,
      projectedEndMinor: projectedEnd,
      netDeltaMinor: sumMinor([projectedEnd, -liquid], "net delta"),
      scheduledInflowMinor: scheduledInflow,
      scheduledOutflowMinor: scheduledOutflow,
      variableSpendMinor: variableBase,
      lowestBalance: {
        date: lowest.date,
        dayOffset: lowest.dayOffset,
        baseMinor: lowest.baseMinor,
        lowerMinor: lowest.lowerMinor
      },
      firstNegativeDate,
      daysBelowZero,
      scheduleDriftMinor: sumMinor([liveKnownNet, -snapshotKnownNet], "schedule drift")
    },
    path,
    events: events.map((event) => ({
      date: event.date,
      kind: event.kind,
      direction: event.direction,
      label: event.label,
      amountMinor: event.amountMinor,
      significant: event.amountMinor * 10 >= significantThreshold
    })),
    history: input.history
  };
}
