import { z } from "zod";

const NonNegativeMinorSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const SignedMinorSchema = z
  .number()
  .int()
  .min(Number.MIN_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER);

export const InsightsOverviewCalloutSchema = z.object({
  id: z.string(),
  tone: z.enum(["positive", "warning", "neutral"]),
  title: z.string(),
  detail: z.string(),
  href: z.string()
});

export const InsightsMerchantCreepItemSchema = z.object({
  description: z.string(),
  currentMinor: NonNegativeMinorSchema,
  prevMinor: NonNegativeMinorSchema,
  deltaMinor: SignedMinorSchema,
  txnCount: z.number().int().nonnegative()
});

export const InsightsDayPatternItemSchema = z.object({
  label: z.string(),
  avgDailyMinor: NonNegativeMinorSchema,
  totalMinor: NonNegativeMinorSchema
});

export const InsightsOverviewSummarySchema = z.object({
  currentSpendMinor: NonNegativeMinorSchema,
  prevSpendMinor: NonNegativeMinorSchema,
  momDeltaMinor: SignedMinorSchema,
  momDeltaPct: z.number().nullable(),
  weekdayDailyAvgMinor: NonNegativeMinorSchema,
  weekendDailyAvgMinor: NonNegativeMinorSchema,
  activeRecurringMonthlyMinor: NonNegativeMinorSchema,
  activeSubscriptionCount: z.number().int().nonnegative()
});

export const InsightsOverviewSchema = z.object({
  asOf: z.coerce.date(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  prevMonth: z.string().regex(/^\d{4}-\d{2}$/),
  summary: InsightsOverviewSummarySchema,
  weekdayVsWeekend: z.array(InsightsDayPatternItemSchema),
  topMerchants: z.array(InsightsMerchantCreepItemSchema),
  callouts: z.array(InsightsOverviewCalloutSchema)
});

export type InsightsOverviewCallout = z.infer<typeof InsightsOverviewCalloutSchema>;
export type InsightsMerchantCreepItem = z.infer<typeof InsightsMerchantCreepItemSchema>;
export type InsightsDayPatternItem = z.infer<typeof InsightsDayPatternItemSchema>;
export type InsightsOverviewSummary = z.infer<typeof InsightsOverviewSummarySchema>;
export type InsightsOverview = z.infer<typeof InsightsOverviewSchema>;
