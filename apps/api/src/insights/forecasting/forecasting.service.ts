import { Injectable, Optional } from "@nestjs/common";
import {
  CashflowForecastSnapshotSchema,
  type CashflowForecastHorizon,
  type CashflowForecastHorizonStatus,
  type CashflowForecastOverview,
  type CashflowForecastSnapshot
} from "@treasury-ops/shared";

import { DependencyUnavailableError } from "../../common/errors/dependency-unavailable.error.js";
import { toISTCalendarDate } from "../../common/time/ist.js";
import { safeIntegerFromBigInt } from "../../common/statistics/index.js";
import { calibratedRange, forecastOne, selectForecastModel } from "./forecast-models.js";
import {
  CASHFLOW_FORECAST_MINIMUM_DAYS,
  CASHFLOW_FORECAST_MINIMUM_ORIGINS,
  CASHFLOW_FORECAST_RESOURCE_CONTRACT,
  CASHFLOW_FORECAST_VERSION
} from "./forecasting.constants.js";
import {
  buildCashflowOverview,
  scheduledCashEvents,
  scheduledTotals
} from "./forecast-schedule.js";
import { ForecastingQueue } from "./forecasting.queue.js";
import { ForecastingRepository, type ForecastInputs } from "./forecasting.repository.js";

export const CASHFLOW_FORECAST_HORIZONS: readonly CashflowForecastHorizon[] = [30, 60, 90];
const HISTORY_LIMIT = 30;

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}
function integerSum(values: readonly number[], label: string): number {
  return safeIntegerFromBigInt(
    values.reduce((sum, value) => sum + BigInt(value), 0n),
    label
  );
}

interface VariableSpendEvidence {
  readonly values: readonly number[];
  readonly evaluation: ReturnType<typeof selectForecastModel> | null;
  readonly sufficient: boolean;
  readonly variableDaily: number;
  readonly excludedTransfers: number;
  readonly excludedPurchases: number;
  readonly excludedRecurring: number;
}

/** Horizon-independent: daily variable-spend series and the selected model, computed once per run. */
function prepareVariableSpendEvidence(input: ForecastInputs, asOf: Date): VariableSpendEvidence {
  const daily = new Map<string, number>();
  let excludedTransfers = 0;
  let excludedPurchases = 0;
  let excludedRecurring = 0;
  for (const transaction of input.transactions) {
    if (transaction.type !== "expense") continue;
    if (transaction.transferGroupId !== null) {
      excludedTransfers += 1;
      continue;
    }
    if (transaction.accountType === "credit_card" || transaction.billId !== null) {
      excludedPurchases += 1;
      continue;
    }
    if (input.recurringTransactionIds.has(transaction.id)) {
      excludedRecurring += 1;
      continue;
    }
    const key = toISTCalendarDate(transaction.occurredAt);
    daily.set(key, (daily.get(key) ?? 0) + transaction.amountMinor);
  }
  const values: number[] = [];
  for (let offset = CASHFLOW_FORECAST_RESOURCE_CONTRACT.lookbackDays - 1; offset >= 0; offset -= 1)
    values.push(daily.get(toISTCalendarDate(addDays(asOf, -offset))) ?? 0);
  const evaluation = input.rowBudgetHit ? null : selectForecastModel(values);
  const sufficient = evaluation !== null && evaluation.origins >= CASHFLOW_FORECAST_MINIMUM_ORIGINS;
  const variableDaily =
    sufficient && evaluation !== null ? forecastOne(evaluation.model, values) : 0;
  return {
    values,
    evaluation,
    sufficient,
    variableDaily,
    excludedTransfers,
    excludedPurchases,
    excludedRecurring
  };
}

@Injectable()
export class ForecastingService {
  constructor(
    private readonly repository: ForecastingRepository,
    @Optional() private readonly queue?: ForecastingQueue
  ) {}
  async getLatest(userId: string, days: 30 | 60 | 90): Promise<CashflowForecastSnapshot | null> {
    return this.repository.findLatest(userId, days);
  }

  /**
   * Read-only overview: latest snapshot for the requested horizon (falling
   * back to the nearest available one), projected daily path, live scheduled
   * events, and the recent projection trend. Never computes a new snapshot.
   */
  async getOverview(
    userId: string,
    days: CashflowForecastHorizon
  ): Promise<CashflowForecastOverview> {
    const latest = await Promise.all(
      CASHFLOW_FORECAST_HORIZONS.map(async (horizon) => this.repository.findLatest(userId, horizon))
    );
    const horizons: CashflowForecastHorizonStatus[] = CASHFLOW_FORECAST_HORIZONS.map(
      (horizonDays, index) => {
        const snapshot = latest[index] ?? null;
        return {
          horizonDays,
          available: snapshot !== null,
          eligible: snapshot?.metrics.eligibleForHorizon ?? false
        };
      }
    );
    const requestedIndex = CASHFLOW_FORECAST_HORIZONS.indexOf(days);
    const snapshot =
      latest[requestedIndex] ?? latest.find((candidate) => candidate !== null) ?? null;
    if (snapshot === null) return { status: "pending", horizonDays: days, horizons };

    const [schedule, history] = await Promise.all([
      this.repository.findScheduleInputs(userId, snapshot.asOf),
      this.repository.findHistory(userId, snapshot.horizonDays, HISTORY_LIMIT)
    ]);
    return buildCashflowOverview({
      snapshot,
      events: scheduledCashEvents(
        schedule.knownStreams,
        schedule.billsDue,
        snapshot.asOf,
        snapshot.horizonDays
      ),
      history,
      horizons
    });
  }

  /**
   * Queues an on-demand recompute for this user. The job id is derived from
   * the caller's idempotency key, so replays collapse onto one job; the
   * snapshot insert is itself idempotent on (user, asOf, horizon, digest).
   */
  async requestRecompute(userId: string, idempotencyKey: string, now: Date): Promise<void> {
    if (this.queue === undefined) {
      throw new DependencyUnavailableError("Cash-flow forecast queue is unavailable.");
    }
    await this.queue.enqueue(userId, now, { requestKey: idempotencyKey });
  }

  /** Worker-only computation: reads bounded inputs once, persists one immutable snapshot per horizon. */
  async computeUser(userId: string, asOf: Date): Promise<readonly CashflowForecastSnapshot[]> {
    const input = await this.repository.findInputs(userId, asOf);
    const started = Date.now();
    const evidence = prepareVariableSpendEvidence(input, asOf);
    const snapshots: CashflowForecastSnapshot[] = [];
    for (const horizon of CASHFLOW_FORECAST_HORIZONS) {
      const snapshot = this.computeHorizon(input, evidence, asOf, horizon, started);
      snapshots.push(await this.repository.insertSnapshot(userId, snapshot));
    }
    return snapshots;
  }

  private computeHorizon(
    input: ForecastInputs,
    evidence: VariableSpendEvidence,
    asOf: Date,
    horizonDays: CashflowForecastHorizon,
    started: number
  ): CashflowForecastSnapshot {
    const { values, evaluation, sufficient, variableDaily } = evidence;
    const { excludedTransfers, excludedPurchases, excludedRecurring } = evidence;
    const variablePoint = safeIntegerFromBigInt(
      BigInt(variableDaily) * BigInt(horizonDays),
      "variable forecast amount"
    );
    const variableRange =
      sufficient && evaluation !== null
        ? calibratedRange(
            variablePoint,
            evaluation.residuals.map((value) => value * horizonDays)
          )
        : { lowerMinor: 0, upperMinor: 0, coverageBps: null };
    const totals = scheduledTotals(
      scheduledCashEvents(input.knownStreams, input.billsDue, asOf, horizonDays)
    );
    const knownIncome = totals.knownIncomeMinor;
    const knownOutflow = totals.knownOutflowMinor;
    const billsDue = totals.billsDueMinor;
    const point = integerSum(
      [input.liquidBalanceMinor, knownIncome, -knownOutflow, -billsDue, -variablePoint],
      "forecast point balance"
    );
    const conservative = integerSum(
      [input.liquidBalanceMinor, knownIncome, -knownOutflow, -billsDue, -variableRange.upperMinor],
      "forecast conservative balance"
    );
    const resources = {
      rowsScanned: input.transactions.length,
      runtimeMs: Date.now() - started,
      rowBudgetHit: input.rowBudgetHit,
      timedOut: false,
      outcome: input.rowBudgetHit
        ? { status: "degraded" as const, reason: "resource_limit" as const }
        : sufficient
          ? { status: "completed" as const }
          : { status: "abstained" as const, reason: "insufficient_history" as const }
    };
    return CashflowForecastSnapshotSchema.parse({
      id: crypto.randomUUID(),
      asOf,
      horizonDays,
      modelVersion: CASHFLOW_FORECAST_VERSION,
      inputWatermark: input.watermark,
      sufficiency: sufficient
        ? {
            status: "sufficient",
            observationCount: values.length,
            minimumRequired: CASHFLOW_FORECAST_MINIMUM_DAYS
          }
        : {
            status: "insufficient",
            reason: input.rowBudgetHit ? "resource_limit" : "insufficient_history",
            observationCount: values.length,
            minimumRequired: CASHFLOW_FORECAST_MINIMUM_DAYS
          },
      resources,
      model: sufficient && evaluation !== null ? evaluation.model : "known_cashflow_only",
      pointBalanceMinor: point,
      range: {
        lowerMinor: conservative,
        upperMinor: integerSum(
          [
            input.liquidBalanceMinor,
            knownIncome,
            -knownOutflow,
            -billsDue,
            -variableRange.lowerMinor
          ],
          "forecast optimistic balance"
        ),
        observedCoverageBps: variableRange.coverageBps,
        label: "historical_range"
      },
      assumptions: {
        liquidBalanceMinor: input.liquidBalanceMinor,
        knownRecurringInflowMinor: knownIncome,
        knownRecurringOutflowMinor: knownOutflow,
        creditCardBillsDueMinor: billsDue,
        excludedCreditCardPurchaseCount: excludedPurchases,
        excludedTransferCount: excludedTransfers,
        variableSpendExcludedRecurringCount: excludedRecurring,
        asOfDeterministic: true
      },
      metrics: {
        evaluatedOriginCount: evaluation?.origins ?? 0,
        maeMinor: evaluation?.maeMinor ?? null,
        maseBps: null,
        baselineMaeMinor: null,
        residualCount: evaluation?.residuals.length ?? 0,
        observedCoverageBps: variableRange.coverageBps,
        eligibleForHorizon: horizonDays === 30 && sufficient
      },
      shortfall: {
        hasPotentialShortfall: conservative < 0,
        firstPotentialShortfallDate:
          conservative < 0 ? toISTCalendarDate(addDays(asOf, horizonDays)) : null,
        conservativeBalanceMinor: conservative,
        mode: "read_only"
      },
      computedAt: new Date()
    });
  }
}
