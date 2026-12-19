import { Inject, Injectable } from "@nestjs/common";
import {
  CategoriesOverviewSchema,
  MonthSchema,
  buildCategoryForest,
  buildCategoryRollupNodes,
  collectAncestorIds,
  MonthlyRollupSchema,
  parseSafeIntegerMinor,
  type CategoriesOverview,
  type Month,
  type TopCategorySpendItem
} from "@treasury-ops/shared";
import { and, eq, gte, isNull, lt, sql } from "drizzle-orm";

import { isActiveAssetFunding } from "../common/db/asset-funding-active.js";
import { DATABASE_CONNECTION, type DrizzleDb } from "../common/db/db.module.js";
import { stripNulls } from "../common/db/strip-nulls.js";
import {
  assetFundings,
  budgets,
  categoryRules,
  monthlyRollups,
  transactions
} from "../common/db/schema/index.js";
import { istMonthBounds, toISTMonth } from "../common/time/ist.js";
import { CategoryRepository } from "./category.repository.js";

@Injectable()
export class CategoryOverviewService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb,
    private readonly categories: CategoryRepository
  ) {}

  async getOverview(userId: string, requestedPeriod?: Month): Promise<CategoriesOverview> {
    const period = requestedPeriod ?? MonthSchema.parse(toISTMonth(new Date()));
    const { start: periodStart, end: periodEnd } = istMonthBounds(period);

    const [allCategories, rulesRows, budgetRows, rollupRow, uncategorizedRows] = await Promise.all([
      this.categories.list(userId, true),
      this.db
        .select({ categoryId: categoryRules.categoryId })
        .from(categoryRules)
        .where(eq(categoryRules.userId, userId)),
      this.db
        .select({
          categoryId: budgets.categoryId,
          limitMinor: budgets.limitMinor,
          isArchived: budgets.isArchived
        })
        .from(budgets)
        .where(eq(budgets.userId, userId)),
      this.db
        .select()
        .from(monthlyRollups)
        .where(and(eq(monthlyRollups.userId, userId), eq(monthlyRollups.month, period))),
      this.db
        .select({
          txnCount: sql<number>`count(*)::int`,
          spentMinor: sql<string>`coalesce(sum(${transactions.amountMinor}), 0)::bigint`
        })
        .from(transactions)
        .leftJoin(
          assetFundings,
          and(
            eq(assetFundings.userId, userId),
            eq(assetFundings.transactionId, transactions.id),
            isActiveAssetFunding()
          )
        )
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.status, "posted"),
            eq(transactions.type, "expense"),
            eq(transactions.purpose, "ordinary"),
            isNull(transactions.categoryId),
            isNull(transactions.transferGroupId),
            isNull(assetFundings.id),
            gte(transactions.occurredAt, periodStart),
            lt(transactions.occurredAt, periodEnd)
          )
        )
    ]);

    const rawRollup = rollupRow[0];
    const parsedRollup =
      rawRollup === undefined ? null : MonthlyRollupSchema.parse(stripNulls(rawRollup));

    const ruleCountByCat = new Map<string, number>();
    for (const r of rulesRows) {
      ruleCountByCat.set(r.categoryId, (ruleCountByCat.get(r.categoryId) ?? 0) + 1);
    }

    const activeBudgetsMap = new Map<string, number>();
    for (const b of budgetRows) {
      if (!b.isArchived) activeBudgetsMap.set(b.categoryId, b.limitMinor);
    }

    const forest = buildCategoryForest(allCategories);
    const nodes = buildCategoryRollupNodes(allCategories, parsedRollup?.byCategory ?? []);
    const nodeByCatId = new Map(nodes.map((n) => [n.categoryId, n]));
    const catById = new Map(allCategories.map((c) => [c.id, c]));

    const active = allCategories.filter((c) => !c.isArchived);
    const topSpendingCategories: TopCategorySpendItem[] = active
      .filter((c) => c.kind === "expense")
      .filter(
        (c) =>
          !collectAncestorIds(forest, c.id).some((pid) => catById.get(pid)?.isArchived === false)
      )
      .map((c) => {
        const node = nodeByCatId.get(c.id);
        const spentMinor = node?.totalSpentMinor ?? 0;
        const txnCount = node?.totalTxnCount ?? 0;
        const limitMinor = activeBudgetsMap.get(c.id) ?? null;
        return {
          categoryId: c.id,
          name: c.name,
          color: c.color ?? null,
          spentMinor,
          limitMinor,
          utilizationBps:
            limitMinor !== null && limitMinor > 0
              ? Math.round((spentMinor / limitMinor) * 10_000)
              : null,
          txnCount
        };
      })
      .filter((item) => item.spentMinor > 0 || item.limitMinor !== null)
      .sort((a, b) => b.spentMinor - a.spentMinor)
      .slice(0, 10);

    const ruleHitCounts = [...ruleCountByCat.entries()].map(([categoryId, ruleCount]) => ({
      categoryId,
      ruleCount
    }));

    return CategoriesOverviewSchema.parse({
      period,
      summary: {
        activeCount: active.length,
        archivedCount: allCategories.length - active.length,
        expenseCount: active.filter((c) => c.kind === "expense").length,
        incomeCount: active.filter((c) => c.kind === "income").length,
        uncategorizedTxnCount: uncategorizedRows[0]?.txnCount ?? 0,
        uncategorizedSpentMinor:
          uncategorizedRows[0] === undefined
            ? 0
            : parseSafeIntegerMinor(uncategorizedRows[0].spentMinor),
        ruleCoveredCount: active.filter((c) => (ruleCountByCat.get(c.id) ?? 0) > 0).length,
        budgetedCount: active.filter((c) => activeBudgetsMap.has(c.id)).length
      },
      categories: allCategories,
      rollup: parsedRollup,
      budgets: [],
      ruleHitCounts,
      topSpendingCategories
    });
  }
}
