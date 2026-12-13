import { z } from "zod";

import { AccountIdSchema, AccountSchema } from "./account.js";
import {
  CategoryColorSchema,
  CategoryIconSchema,
  CategoryIdSchema,
  CategorySchema
} from "./category.js";
import { RecurringRuleIdSchema, RecurringRuleSchema, RecurringStatsSchema } from "./recurring.js";
import { DetectedStreamPageSchema } from "./recurring-detection.js";
import { RecurringReconciliationReviewItemSchema } from "./recurring-reconciliation.js";
import { TransactionTypeSchema } from "./transaction.js";

const NonNegativeMinorSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const PositiveMinorSchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);

export const RecurringCadenceBucketSchema = z.enum([
  "daily",
  "weekly",
  "monthly",
  "yearly",
  "custom"
]);

export const RecurringOverviewSummarySchema = z.object({
  monthlyCommitmentMinor: NonNegativeMinorSchema,
  annualizedCostMinor: NonNegativeMinorSchema,
  annualizedIncomeMinor: NonNegativeMinorSchema,
  dueNext7dCount: z.number().int().min(0),
  dueNext7dExpenseMinor: NonNegativeMinorSchema,
  dueNext7dIncomeMinor: NonNegativeMinorSchema,
  detectedStreamsCount: z.number().int().min(0),
  pendingReconciliationsCount: z.number().int().min(0)
});

export const RecurringUpcomingItemSchema = z.object({
  recurringRuleId: RecurringRuleIdSchema,
  description: z.string().min(1),
  type: TransactionTypeSchema,
  amountMinor: PositiveMinorSchema,
  dueAt: z.coerce.date(),
  daysUntil: z.number().int().min(0),
  accountId: AccountIdSchema,
  accountName: z.string().nullable(),
  categoryId: CategoryIdSchema.optional(),
  categoryName: z.string().nullable(),
  categoryColor: CategoryColorSchema.optional(),
  autoPost: z.boolean()
});

export const RecurringCadenceMixItemSchema = z.object({
  cadence: RecurringCadenceBucketSchema,
  label: z.string().min(1),
  rulesCount: z.number().int().min(0),
  annualExpenseMinor: NonNegativeMinorSchema,
  monthlyEquivalentMinor: NonNegativeMinorSchema,
  sharePct: z.number().min(0).max(100)
});

export const RecurringCategoryMixItemSchema = z.object({
  categoryId: CategoryIdSchema.optional(),
  name: z.string().min(1),
  color: CategoryColorSchema.optional(),
  icon: CategoryIconSchema.optional(),
  rulesCount: z.number().int().min(0),
  annualExpenseMinor: NonNegativeMinorSchema,
  monthlyEquivalentMinor: NonNegativeMinorSchema,
  sharePct: z.number().min(0).max(100)
});

export const RecurringOverviewSchema = z.object({
  summary: RecurringOverviewSummarySchema,
  stats: RecurringStatsSchema,
  rules: z.array(RecurringRuleSchema),
  reconciliations: z.array(RecurringReconciliationReviewItemSchema),
  detectedStreams: DetectedStreamPageSchema,
  accounts: z.array(AccountSchema),
  categories: z.array(CategorySchema),
  upcoming: z.array(RecurringUpcomingItemSchema),
  cadenceMix: z.array(RecurringCadenceMixItemSchema),
  categoryMix: z.array(RecurringCategoryMixItemSchema)
});

export type RecurringCadenceBucket = z.infer<typeof RecurringCadenceBucketSchema>;
export type RecurringOverviewSummary = z.infer<typeof RecurringOverviewSummarySchema>;
export type RecurringUpcomingItem = z.infer<typeof RecurringUpcomingItemSchema>;
export type RecurringCadenceMixItem = z.infer<typeof RecurringCadenceMixItemSchema>;
export type RecurringCategoryMixItem = z.infer<typeof RecurringCategoryMixItemSchema>;
export type RecurringOverview = z.infer<typeof RecurringOverviewSchema>;
