import { z } from "zod";

import {
  AlgorithmResourceUsageSchema,
  AlgorithmSufficiencySchema
} from "./algorithm-evaluation.js";

const SafeMinorSchema = z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const SafeNonNegativeSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const BasisPointsSchema = z.number().int().min(0).max(10_000);

export const CashflowForecastHorizonSchema = z.union([z.literal(30), z.literal(60), z.literal(90)]);
export const CashflowForecastModelSchema = z.enum([
  "known_cashflow_only",
  "seasonal_naive",
  "trailing_median",
  "ses",
  "croston",
  "sba",
  "tsb"
]);
export const CashflowForecastRangeSchema = z
  .object({
    lowerMinor: SafeMinorSchema,
    upperMinor: SafeMinorSchema,
    observedCoverageBps: BasisPointsSchema.nullable(),
    label: z.literal("historical_range")
  })
  .readonly()
  .superRefine((value, ctx) => {
    if (value.lowerMinor > value.upperMinor)
      ctx.addIssue({
        code: "custom",
        message: "lowerMinor must not exceed upperMinor",
        path: ["lowerMinor"]
      });
  });
export const CashflowForecastAssumptionsSchema = z
  .object({
    liquidBalanceMinor: SafeMinorSchema,
    knownRecurringInflowMinor: SafeNonNegativeSchema,
    knownRecurringOutflowMinor: SafeNonNegativeSchema,
    creditCardBillsDueMinor: SafeNonNegativeSchema,
    excludedCreditCardPurchaseCount: SafeNonNegativeSchema,
    excludedTransferCount: SafeNonNegativeSchema,
    variableSpendExcludedRecurringCount: SafeNonNegativeSchema,
    asOfDeterministic: z.literal(true)
  })
  .readonly();
export const CashflowForecastMetricsSchema = z
  .object({
    evaluatedOriginCount: SafeNonNegativeSchema,
    maeMinor: SafeNonNegativeSchema.nullable(),
    maseBps: SafeNonNegativeSchema.nullable(),
    baselineMaeMinor: SafeNonNegativeSchema.nullable(),
    residualCount: SafeNonNegativeSchema,
    observedCoverageBps: BasisPointsSchema.nullable(),
    eligibleForHorizon: z.boolean()
  })
  .readonly();
export const CashflowForecastInputWatermarkSchema = z
  .object({
    asOf: z.coerce.date(),
    latestOccurredAt: z.coerce.date().nullable(),
    latestUpdatedAt: z.coerce.date().nullable(),
    rowCount: SafeNonNegativeSchema,
    digest: z.string().regex(/^[a-f0-9]{64}$/)
  })
  .readonly();
export const CashflowForecastShortfallSchema = z
  .object({
    hasPotentialShortfall: z.boolean(),
    firstPotentialShortfallDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
    conservativeBalanceMinor: SafeMinorSchema,
    mode: z.literal("read_only")
  })
  .readonly();
export const CashflowForecastSnapshotSchema = z
  .object({
    id: z.string().uuid(),
    asOf: z.coerce.date(),
    horizonDays: CashflowForecastHorizonSchema,
    modelVersion: z.number().int().positive(),
    inputWatermark: CashflowForecastInputWatermarkSchema,
    sufficiency: AlgorithmSufficiencySchema,
    resources: AlgorithmResourceUsageSchema,
    model: CashflowForecastModelSchema,
    pointBalanceMinor: SafeMinorSchema,
    range: CashflowForecastRangeSchema,
    assumptions: CashflowForecastAssumptionsSchema,
    metrics: CashflowForecastMetricsSchema,
    shortfall: CashflowForecastShortfallSchema,
    computedAt: z.coerce.date()
  })
  .readonly();
const toFirstItem = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value);
const toNumericHorizon = (value: unknown): unknown => {
  const item = toFirstItem(value);
  return typeof item === "string" ? Number(item) : item;
};

export const CashflowForecastQuerySchema = z.object({
  days: z.preprocess(toNumericHorizon, CashflowForecastHorizonSchema).default(30)
});

export type CashflowForecastSnapshot = z.infer<typeof CashflowForecastSnapshotSchema>;
export type CashflowForecastQuery = z.infer<typeof CashflowForecastQuerySchema>;

const CalendarDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const PositiveMinorSchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);

/** A scheduled cash movement inside the forecast window (IST calendar date). */
export const CashflowForecastEventSchema = z
  .object({
    date: CalendarDateSchema,
    kind: z.enum(["recurring_income", "recurring_expense", "card_bill"]),
    direction: z.enum(["inflow", "outflow"]),
    label: z.string().min(1).max(120),
    amountMinor: PositiveMinorSchema,
    /** True for movements large enough to mark on the trajectory chart. */
    significant: z.boolean()
  })
  .readonly();

/**
 * One day of the projected balance path. `baseMinor` follows the point
 * estimate; `lowerMinor`/`upperMinor` spread the calibrated variable-spend
 * range linearly across the window.
 */
export const CashflowForecastPathPointSchema = z
  .object({
    date: CalendarDateSchema,
    dayOffset: SafeNonNegativeSchema,
    baseMinor: SafeMinorSchema,
    lowerMinor: SafeMinorSchema,
    upperMinor: SafeMinorSchema,
    scheduledNetMinor: SafeMinorSchema
  })
  .readonly();

export const CashflowForecastHorizonStatusSchema = z
  .object({
    horizonDays: CashflowForecastHorizonSchema,
    available: z.boolean(),
    /** Backend accuracy/coverage criteria are met for this horizon's range. */
    eligible: z.boolean()
  })
  .readonly();

export const CashflowForecastHistoryPointSchema = z
  .object({
    asOf: z.coerce.date(),
    pointBalanceMinor: SafeMinorSchema,
    lowerMinor: SafeMinorSchema,
    upperMinor: SafeMinorSchema
  })
  .readonly();

export const CashflowForecastOverviewSummarySchema = z
  .object({
    startingCashMinor: SafeMinorSchema,
    projectedEndMinor: SafeMinorSchema,
    netDeltaMinor: SafeMinorSchema,
    scheduledInflowMinor: SafeNonNegativeSchema,
    scheduledOutflowMinor: SafeNonNegativeSchema,
    variableSpendMinor: SafeMinorSchema,
    lowestBalance: z
      .object({
        date: CalendarDateSchema,
        dayOffset: SafeNonNegativeSchema,
        baseMinor: SafeMinorSchema,
        lowerMinor: SafeMinorSchema
      })
      .readonly(),
    /** First day the base path drops below zero, if it does. */
    firstNegativeDate: CalendarDateSchema.nullable(),
    daysBelowZero: SafeNonNegativeSchema,
    /**
     * Live scheduled net flow minus the snapshot's scheduled net flow. Non-zero
     * when recurring streams or bills changed after the snapshot was computed.
     */
    scheduleDriftMinor: SafeMinorSchema
  })
  .readonly();

export const CashflowForecastOverviewSchema = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("ready"),
      horizonDays: CashflowForecastHorizonSchema,
      horizons: z.array(CashflowForecastHorizonStatusSchema).readonly(),
      forecast: CashflowForecastSnapshotSchema,
      summary: CashflowForecastOverviewSummarySchema,
      path: z.array(CashflowForecastPathPointSchema).readonly(),
      events: z.array(CashflowForecastEventSchema).readonly(),
      history: z.array(CashflowForecastHistoryPointSchema).readonly()
    })
    .readonly(),
  z
    .object({
      status: z.literal("pending"),
      horizonDays: CashflowForecastHorizonSchema,
      horizons: z.array(CashflowForecastHorizonStatusSchema).readonly()
    })
    .readonly()
]);

export type CashflowForecastEvent = z.infer<typeof CashflowForecastEventSchema>;
export type CashflowForecastPathPoint = z.infer<typeof CashflowForecastPathPointSchema>;
export type CashflowForecastHorizonStatus = z.infer<typeof CashflowForecastHorizonStatusSchema>;
export type CashflowForecastHistoryPoint = z.infer<typeof CashflowForecastHistoryPointSchema>;
export type CashflowForecastOverviewSummary = z.infer<typeof CashflowForecastOverviewSummarySchema>;
export type CashflowForecastOverview = z.infer<typeof CashflowForecastOverviewSchema>;
export type CashflowForecastHorizon = z.infer<typeof CashflowForecastHorizonSchema>;

export const CashflowForecastRecomputeResponseSchema = z
  .object({
    status: z.literal("queued"),
    requestedAt: z.coerce.date()
  })
  .readonly();
export type CashflowForecastRecomputeResponse = z.infer<
  typeof CashflowForecastRecomputeResponseSchema
>;
