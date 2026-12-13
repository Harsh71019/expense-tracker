import { Inject, Injectable } from "@nestjs/common";
import {
  CategoryRulesOverviewSchema,
  type CategoryRuleHitCount,
  type CategoryRuleUnmatchedMerchant,
  type CategoryRulesOverview
} from "@treasury-ops/shared";
import { and, eq, gte, sql } from "drizzle-orm";

import { CategoryRepository } from "../categories/category.repository.js";
import { DATABASE_CONNECTION, type DrizzleDb } from "../common/db/db.module.js";
import { transactions } from "../common/db/schema/index.js";
import { CategoryRuleRepository } from "./category-rule.repository.js";

const NINETY_DAYS_MS = 90 * 86_400_000;

@Injectable()
export class CategoryRulesOverviewService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb,
    private readonly rules: CategoryRuleRepository,
    private readonly categories: CategoryRepository
  ) {}

  async getOverview(userId: string, asOf: Date = new Date()): Promise<CategoryRulesOverview> {
    const windowStart = new Date(asOf.getTime() - NINETY_DAYS_MS);
    const [allRules, allCategories, recentExpenses] = await Promise.all([
      this.rules.list(userId),
      this.categories.list(userId, false),
      this.db
        .select({
          description: transactions.description,
          categoryId: transactions.categoryId,
          amountMinor: transactions.amountMinor
        })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.status, "posted"),
            eq(transactions.type, "expense"),
            sql`${transactions.transferGroupId} IS NULL`,
            gte(transactions.occurredAt, windowStart)
          )
        )
        .limit(5_000)
    ]);

    const coveredCategoryIds = new Set(allRules.map((r) => r.categoryId));
    const coveredCategoryCount = allCategories.filter((c) => coveredCategoryIds.has(c.id)).length;
    const coveragePercent =
      allCategories.length > 0
        ? Math.round((coveredCategoryCount / allCategories.length) * 100)
        : 0;

    const hitMap = new Map<string, number>();
    const unmatchedMap = new Map<
      string,
      { description: string; count: number; totalMinor: number }
    >();
    let autoMatchedCount = 0;

    for (const txn of recentExpenses) {
      const lowerDesc = txn.description.toLowerCase();
      const matchedRule = allRules.find((r) => lowerDesc.includes(r.pattern.toLowerCase()));
      if (matchedRule !== undefined) {
        autoMatchedCount += 1;
        hitMap.set(matchedRule.id, (hitMap.get(matchedRule.id) ?? 0) + 1);
      } else if (txn.categoryId === null) {
        const rawDesc = txn.description.trim();
        const key = rawDesc.toLowerCase();
        if (key.length > 0) {
          const prev = unmatchedMap.get(key) ?? {
            description: rawDesc,
            count: 0,
            totalMinor: 0
          };
          prev.count += 1;
          prev.totalMinor += txn.amountMinor;
          unmatchedMap.set(key, prev);
        }
      }
    }

    const ruleHitCounts: CategoryRuleHitCount[] = allRules.map((r) => ({
      ruleId: r.id,
      hitCount: hitMap.get(r.id) ?? 0
    }));

    const topUnmatchedMerchants: CategoryRuleUnmatchedMerchant[] = [...unmatchedMap.values()]
      .sort((a, b) => b.count - a.count || b.totalMinor - a.totalMinor)
      .slice(0, 8);

    const recentExpenseCount = recentExpenses.length;
    const autoMatchRatePct =
      recentExpenseCount > 0 ? Math.round((autoMatchedCount / recentExpenseCount) * 100) : 0;

    return CategoryRulesOverviewSchema.parse({
      totalRules: allRules.length,
      activeCategoryCount: allCategories.length,
      coveredCategoryCount,
      coveragePercent,
      recentExpenseCount,
      autoMatchedCount,
      autoMatchRatePct,
      ruleHitCounts,
      topUnmatchedMerchants,
      rules: allRules
    });
  }
}
