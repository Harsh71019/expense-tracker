import { z } from "zod";

import { CategoryIdSchema } from "./category.js";

export const CategoryRuleIdSchema = z.string().uuid("Category rule id must be a UUID.");

export const CreateCategoryRuleSchema = z.object({
  /** Case-insensitive substring matched against a transaction description. */
  pattern: z.string().trim().min(1).max(80),
  categoryId: CategoryIdSchema
});

export const CategoryRuleSchema = CreateCategoryRuleSchema.extend({
  id: CategoryRuleIdSchema,
  userId: z.string().min(1),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const CategoryRuleHitCountSchema = z.object({
  ruleId: CategoryRuleIdSchema,
  hitCount: z.number().int().min(0)
});

export const CategoryRuleUnmatchedMerchantSchema = z.object({
  description: z.string(),
  count: z.number().int().min(1),
  totalMinor: z.number().int().min(0)
});

export const CategoryRulesOverviewSchema = z.object({
  totalRules: z.number().int().min(0),
  activeCategoryCount: z.number().int().min(0),
  coveredCategoryCount: z.number().int().min(0),
  coveragePercent: z.number().min(0).max(100),
  recentExpenseCount: z.number().int().min(0),
  autoMatchedCount: z.number().int().min(0),
  autoMatchRatePct: z.number().min(0).max(100),
  ruleHitCounts: z.array(CategoryRuleHitCountSchema),
  topUnmatchedMerchants: z.array(CategoryRuleUnmatchedMerchantSchema),
  rules: z.array(CategoryRuleSchema)
});

export type CategoryRuleId = z.infer<typeof CategoryRuleIdSchema>;
export type CreateCategoryRule = z.infer<typeof CreateCategoryRuleSchema>;
export type CategoryRule = z.infer<typeof CategoryRuleSchema>;
export type CategoryRuleHitCount = z.infer<typeof CategoryRuleHitCountSchema>;
export type CategoryRuleUnmatchedMerchant = z.infer<typeof CategoryRuleUnmatchedMerchantSchema>;
export type CategoryRulesOverview = z.infer<typeof CategoryRulesOverviewSchema>;
