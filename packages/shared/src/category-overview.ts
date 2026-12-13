import { z } from "zod";

import { BudgetProgressSchema } from "./budget.js";
import { CategoryIdSchema, CategorySchema } from "./category.js";
import { MonthSchema, MonthlyRollupSchema } from "./report.js";

export const CategoriesOverviewQuerySchema = z.object({
  period: MonthSchema.optional()
});

export const TopCategorySpendItemSchema = z.object({
  categoryId: CategoryIdSchema,
  name: z.string(),
  color: z.string().nullable(),
  spentMinor: z.number().int().min(0),
  limitMinor: z.number().int().min(0).nullable(),
  utilizationBps: z.number().int().min(0).nullable(),
  txnCount: z.number().int().min(0)
});

export const CategoriesOverviewSummarySchema = z.object({
  activeCount: z.number().int().min(0),
  archivedCount: z.number().int().min(0),
  expenseCount: z.number().int().min(0),
  incomeCount: z.number().int().min(0),
  uncategorizedTxnCount: z.number().int().min(0),
  uncategorizedSpentMinor: z.number().int().min(0),
  ruleCoveredCount: z.number().int().min(0),
  budgetedCount: z.number().int().min(0)
});

export const CategoriesOverviewSchema = z.object({
  period: MonthSchema,
  summary: CategoriesOverviewSummarySchema,
  categories: z.array(CategorySchema),
  rollup: MonthlyRollupSchema.nullable(),
  budgets: z.array(BudgetProgressSchema),
  ruleHitCounts: z.array(
    z.object({
      categoryId: CategoryIdSchema,
      ruleCount: z.number().int().min(0)
    })
  ),
  topSpendingCategories: z.array(TopCategorySpendItemSchema)
});

export type CategoriesOverviewQuery = z.infer<typeof CategoriesOverviewQuerySchema>;
export type TopCategorySpendItem = z.infer<typeof TopCategorySpendItemSchema>;
export type CategoriesOverviewSummary = z.infer<typeof CategoriesOverviewSummarySchema>;
export type CategoriesOverview = z.infer<typeof CategoriesOverviewSchema>;
