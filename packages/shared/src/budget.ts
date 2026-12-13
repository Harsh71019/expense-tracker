import { z } from "zod";

import { CategoryIdSchema } from "./category.js";
import { PageInfoSchema } from "./pagination.js";

const MinorAmountSchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const SignedMinorSchema = z
  .number()
  .int()
  .min(Number.MIN_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER);
const NonNegativeMinorSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

export const BudgetIdSchema = z.string().uuid("Budget id must be a UUID.");

export const UpsertBudgetSchema = z.object({
  limitMinor: MinorAmountSchema
});

export const BudgetSchema = z.object({
  id: BudgetIdSchema,
  userId: z.string().min(1),
  categoryId: CategoryIdSchema,
  limitMinor: MinorAmountSchema,
  isArchived: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const BudgetProgressStateSchema = z.enum(["under", "approaching", "reached"]);
export const BudgetPaceMethodSchema = z.enum(["historical_curve", "linear_calendar", "abstain"]);
export const BudgetPaceEvidenceSchema = z.enum([
  "eligible_history",
  "insufficient_history",
  "ineffective_budget",
  "resource_limit"
]);

/** Read-only pacing output. It never schedules alerts or modifies a budget. */
export const BudgetPaceSchema = z.object({
  method: BudgetPaceMethodSchema,
  version: z.literal(1),
  asOf: z.coerce.date(),
  inputWatermark: z.coerce.date(),
  historyMonths: z.number().int().min(0),
  isSufficient: z.boolean(),
  evidence: z.array(BudgetPaceEvidenceSchema),
  confidenceBps: z.number().int().min(0).max(10_000),
  expectedSpentMinor: NonNegativeMinorSchema.nullable(),
  paceDeltaMinor: SignedMinorSchema.nullable(),
  paceRatioBps: z.number().int().min(0).nullable(),
  projectedMonthEndMinor: NonNegativeMinorSchema.nullable(),
  projectedRangeLowMinor: NonNegativeMinorSchema.nullable(),
  projectedRangeHighMinor: NonNegativeMinorSchema.nullable(),
  projectedUtilizationBps: z.number().int().min(0).nullable()
});

export const BudgetCategorySchema = z.object({
  id: CategoryIdSchema,
  name: z.string(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
  isArchived: z.boolean()
});

export const BudgetProgressSchema = z.object({
  budget: BudgetSchema,
  category: BudgetCategorySchema,
  spentMinor: NonNegativeMinorSchema,
  remainingMinor: SignedMinorSchema,
  utilizationBps: z.number().int().min(0),
  pace: BudgetPaceSchema,
  state: BudgetProgressStateSchema,
  isEffective: z.boolean()
});

export const BudgetOverviewSchema = z.object({
  plannedMinor: NonNegativeMinorSchema,
  spentInBudgetedCategoriesMinor: NonNegativeMinorSchema,
  remainingMinor: SignedMinorSchema,
  unbudgetedSpentMinor: NonNegativeMinorSchema,
  activeBudgetCount: z.number().int().min(0)
});

export const BudgetAlertPolicySchema = z.object({
  thresholdsBps: z.array(z.number().int().min(1).max(10_000))
});

/**
 * `includeArchived` arrives as the string "true"/"false" (or is absent) over
 * the wire — `z.coerce.boolean()` would treat the literal string "false" as
 * truthy, so the query/absent/"true"/"false" cases are enumerated explicitly.
 */
export const ListBudgetsQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  includeArchived: z
    .union([z.literal("true"), z.literal("false")])
    .optional()
    .transform((value) => value === "true")
});

export const BudgetPageSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Month must be in YYYY-MM form."),
  computedAt: z.coerce.date(),
  alertPolicy: BudgetAlertPolicySchema,
  overview: BudgetOverviewSchema,
  items: z.array(BudgetProgressSchema),
  pageInfo: PageInfoSchema
});

export const BudgetsOverviewQuerySchema = z.object({
  period: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Period must be in YYYY-MM form.")
    .optional(),
  includeArchived: z
    .union([z.literal("true"), z.literal("false")])
    .optional()
    .transform((value) => value === "true")
});

export const BudgetChartBarItemSchema = z.object({
  categoryId: CategoryIdSchema,
  categoryName: z.string(),
  color: z.string().nullable(),
  limitMinor: MinorAmountSchema,
  spentMinor: NonNegativeMinorSchema,
  projectedMinor: NonNegativeMinorSchema.nullable(),
  utilizationBps: z.number().int().min(0),
  state: BudgetProgressStateSchema
});

export const BudgetAdherencePointSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  label: z.string(),
  plannedMinor: NonNegativeMinorSchema,
  spentMinor: NonNegativeMinorSchema,
  unbudgetedMinor: NonNegativeMinorSchema
});

export const BudgetsOverviewSummarySchema = z.object({
  plannedMinor: NonNegativeMinorSchema,
  spentInBudgetedCategoriesMinor: NonNegativeMinorSchema,
  remainingMinor: SignedMinorSchema,
  unbudgetedSpentMinor: NonNegativeMinorSchema,
  activeBudgetCount: z.number().int().min(0),
  overallUtilizationBps: z.number().int().min(0),
  expectedUtilizationBps: z.number().int().min(0),
  daysElapsed: z.number().int().min(0),
  daysInMonth: z.number().int().min(1),
  onTrackCount: z.number().int().min(0),
  approachingCount: z.number().int().min(0),
  reachedCount: z.number().int().min(0)
});

export const BudgetsOverviewResponseSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/),
  currentMonth: z.string().regex(/^\d{4}-\d{2}$/),
  isCurrentMonth: z.boolean(),
  computedAt: z.coerce.date(),
  alertPolicy: BudgetAlertPolicySchema,
  overview: BudgetOverviewSchema,
  summary: BudgetsOverviewSummarySchema,
  chartItems: z.array(BudgetChartBarItemSchema),
  trend: z.array(BudgetAdherencePointSchema),
  items: z.array(BudgetProgressSchema)
});

export type BudgetId = z.infer<typeof BudgetIdSchema>;
export type UpsertBudget = z.infer<typeof UpsertBudgetSchema>;
export type Budget = z.infer<typeof BudgetSchema>;
export type BudgetProgressState = z.infer<typeof BudgetProgressStateSchema>;
export type BudgetCategory = z.infer<typeof BudgetCategorySchema>;
export type BudgetProgress = z.infer<typeof BudgetProgressSchema>;
export type BudgetPace = z.infer<typeof BudgetPaceSchema>;
export type BudgetPaceMethod = z.infer<typeof BudgetPaceMethodSchema>;
export type BudgetOverview = z.infer<typeof BudgetOverviewSchema>;
export type BudgetAlertPolicy = z.infer<typeof BudgetAlertPolicySchema>;
export type ListBudgetsQuery = z.infer<typeof ListBudgetsQuerySchema>;
export type BudgetPage = z.infer<typeof BudgetPageSchema>;
export type BudgetsOverviewQuery = z.infer<typeof BudgetsOverviewQuerySchema>;
export type BudgetChartBarItem = z.infer<typeof BudgetChartBarItemSchema>;
export type BudgetAdherencePoint = z.infer<typeof BudgetAdherencePointSchema>;
export type BudgetsOverviewSummary = z.infer<typeof BudgetsOverviewSummarySchema>;
export type BudgetsOverviewResponse = z.infer<typeof BudgetsOverviewResponseSchema>;
