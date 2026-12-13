import { Inject, Injectable } from "@nestjs/common";
import {
  BudgetPageSchema,
  BudgetsOverviewResponseSchema,
  MonthSchema,
  buildCategoryForest,
  collectAncestorIds,
  collectSubtreeIds,
  rollUpMinorAmounts,
  type Budget,
  type BudgetAdherencePoint,
  type BudgetChartBarItem,
  type BudgetId,
  type BudgetOverview,
  type BudgetPage,
  type BudgetsOverviewQuery,
  type BudgetsOverviewResponse,
  type CategoryForest,
  type CategoryId,
  type ListBudgetsQuery,
  type Month,
  type UpsertBudget
} from "@treasury-ops/shared";

import { AuditRepository } from "../audit/audit.repository.js";
import { CategoryRepository } from "../categories/category.repository.js";
import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import { withTxn } from "../common/db/db-txn.js";
import type { DbTx } from "../common/db/db-txn.js";
import { CategoryKindMismatchError } from "../common/errors/category-kind-mismatch.error.js";
import { EntityNotFoundError } from "../common/errors/entity-not-found.error.js";
import {
  addMonthsInIST,
  istMonthBounds,
  listISTMonthDayKeys,
  toISTCalendarDate,
  toISTMonth
} from "../common/time/ist.js";
import {
  BUDGET_PACE_LOOKBACK_MONTHS,
  BUDGET_PACE_MAX_CATEGORIES,
  BUDGET_PACE_MAX_DAILY_ROWS,
  buildBudgetPace,
  type DailyCategorySpend
} from "./budget-pacing.js";
import {
  ALERT_THRESHOLDS_BPS,
  buildBudgetProgress,
  computeUtilizationBps
} from "./budget-progress.js";
import { encodeCursor, type BudgetWithCategory } from "./budget.repository.js";
import { BudgetRepository } from "./budget.repository.js";

const MONTH_SHORT_FMT = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "2-digit",
  timeZone: "Asia/Kolkata"
});

function trailingMonths(period: string, count: number): Month[] {
  const [yStr, mStr] = period.split("-");
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const result: Month[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(year, monthIdx - offset, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    result.push(MonthSchema.parse(`${y}-${m}`));
  }
  return result;
}

@Injectable()
export class BudgetService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb,
    private readonly budgets: BudgetRepository,
    private readonly categories: CategoryRepository,
    private readonly audit: AuditRepository
  ) {}

  async list(userId: string, query: ListBudgetsQuery, now: Date = new Date()): Promise<BudgetPage> {
    const month = toISTMonth(now);
    const [page, all, spendByCategory, categories] = await Promise.all([
      this.budgets.listPage(userId, query),
      this.budgets.listAllWithCategory(userId),
      this.budgets.categorySpendForMonth(userId, month, undefined, now),
      // Archived too: an archived child's spend still counts toward its parent.
      this.categories.list(userId, true)
    ]);
    const forest = buildCategoryForest(categories);
    const rolledUpSpend = rollUpMinorAmounts(forest, spendByCategory);

    const pacedCategoryIds = page.items
      .slice(0, BUDGET_PACE_MAX_CATEGORIES)
      .map((row) => row.category.id);
    // One row per (direct category, day): overlapping subtrees are fetched once
    // and attributed to each budget below.
    const history = await this.budgets.categoryDailySpendHistory(
      userId,
      [...new Set(pacedCategoryIds.flatMap((id) => collectSubtreeIds(forest, id)))],
      addMonthsInIST(now, -BUDGET_PACE_LOOKBACK_MONTHS),
      now
    );
    const resourceLimited = history.length > BUDGET_PACE_MAX_DAILY_ROWS;
    const historyByCategory = groupHistory(history);
    const last = page.items.at(-1);
    return BudgetPageSchema.parse({
      month,
      computedAt: now,
      alertPolicy: { thresholdsBps: ALERT_THRESHOLDS_BPS },
      overview: buildOverview(all, spendByCategory, rolledUpSpend, forest),
      items: page.items.map((row, index) => {
        const spentMinor = rolledUpSpend.get(row.category.id) ?? 0;
        const effective = !row.budget.isArchived && !row.category.isArchived;
        const pace = buildBudgetPace({
          categoryId: row.category.id,
          month,
          asOf: now,
          spentMinor,
          limitMinor: row.budget.limitMinor,
          effective,
          rows: subtreeHistory(forest, historyByCategory, row.category.id),
          resourceLimited: resourceLimited || index >= BUDGET_PACE_MAX_CATEGORIES
        });
        return buildBudgetProgress(row.budget, row.category, spentMinor, pace);
      }),
      pageInfo: {
        nextCursor:
          page.hasMore && last !== undefined
            ? encodeCursor(last.budget.createdAt, last.budget.id)
            : null,
        hasMore: page.hasMore,
        limit: query.limit
      }
    });
  }

  async getOverview(
    userId: string,
    query: BudgetsOverviewQuery,
    now: Date = new Date()
  ): Promise<BudgetsOverviewResponse> {
    const currentMonth = MonthSchema.parse(toISTMonth(now));
    const period = MonthSchema.parse(query.period ?? currentMonth);
    const isCurrentMonth = period === currentMonth;
    const periodBounds = istMonthBounds(period);
    const periodCutoff =
      period < currentMonth ? periodBounds.end : isCurrentMonth ? now : periodBounds.start;
    const daysInMonth = Math.max(1, listISTMonthDayKeys(period).length);
    const daysElapsed =
      period < currentMonth
        ? daysInMonth
        : isCurrentMonth
          ? Math.min(daysInMonth, Number(toISTCalendarDate(now).slice(8, 10)))
          : 0;

    const months = trailingMonths(period, 6);
    const [all, categories, ...monthlySpends] = await Promise.all([
      this.budgets.listAllWithCategory(userId),
      this.categories.list(userId, true),
      ...months.map((m) => {
        const mCutoff =
          m < currentMonth
            ? istMonthBounds(m).end
            : m === currentMonth
              ? now
              : istMonthBounds(m).start;
        return this.budgets.categorySpendForMonth(userId, m, undefined, mCutoff);
      })
    ]);

    const forest = buildCategoryForest(categories);
    const spendForPeriod = monthlySpends.at(-1) ?? new Map<string | null, number>();
    const rolledUpSpend = rollUpMinorAmounts(forest, spendForPeriod);
    const overview = buildOverview(all, spendForPeriod, rolledUpSpend, forest);

    const visibleRows = all
      .filter(
        (row) => query.includeArchived || (!row.budget.isArchived && !row.category.isArchived)
      )
      .sort((a, b) => a.budget.createdAt.getTime() - b.budget.createdAt.getTime());

    const pacedCategoryIds = visibleRows
      .slice(0, BUDGET_PACE_MAX_CATEGORIES)
      .map((row) => row.category.id);
    const history = await this.budgets.categoryDailySpendHistory(
      userId,
      [...new Set(pacedCategoryIds.flatMap((id) => collectSubtreeIds(forest, id)))],
      addMonthsInIST(periodCutoff, -BUDGET_PACE_LOOKBACK_MONTHS),
      periodCutoff
    );
    const resourceLimited = history.length > BUDGET_PACE_MAX_DAILY_ROWS;
    const historyByCategory = groupHistory(history);

    const items = visibleRows.map((row, index) => {
      const spentMinor = rolledUpSpend.get(row.category.id) ?? 0;
      const effective = !row.budget.isArchived && !row.category.isArchived;
      const pace = buildBudgetPace({
        categoryId: row.category.id,
        month: period,
        asOf: periodCutoff,
        spentMinor,
        limitMinor: row.budget.limitMinor,
        effective,
        rows: subtreeHistory(forest, historyByCategory, row.category.id),
        resourceLimited: resourceLimited || index >= BUDGET_PACE_MAX_CATEGORIES
      });
      return buildBudgetProgress(row.budget, row.category, spentMinor, pace);
    });

    const effectiveItems = items.filter((item) => item.isEffective);
    const chartItems: BudgetChartBarItem[] = effectiveItems
      .slice()
      .sort((a, b) => b.utilizationBps - a.utilizationBps || b.spentMinor - a.spentMinor)
      .slice(0, 12)
      .map((item) => ({
        categoryId: item.category.id,
        categoryName: item.category.name,
        color: item.category.color,
        limitMinor: item.budget.limitMinor,
        spentMinor: item.spentMinor,
        projectedMinor: item.pace.projectedMonthEndMinor,
        utilizationBps: item.utilizationBps,
        state: item.state
      }));

    const trend: BudgetAdherencePoint[] = months.map((m, idx) => {
      const monthSpend = monthlySpends[idx] ?? new Map<string | null, number>();
      const rolled = rollUpMinorAmounts(forest, monthSpend);
      const ov = buildOverview(all, monthSpend, rolled, forest);
      return {
        month: m,
        label: MONTH_SHORT_FMT.format(istMonthBounds(m).start),
        plannedMinor: ov.plannedMinor,
        spentMinor: ov.spentInBudgetedCategoriesMinor,
        unbudgetedMinor: ov.unbudgetedSpentMinor
      };
    });

    const overallUtilizationBps =
      overview.plannedMinor > 0
        ? computeUtilizationBps(overview.spentInBudgetedCategoriesMinor, overview.plannedMinor)
        : 0;
    const expectedUtilizationBps = Math.round((daysElapsed / daysInMonth) * 10_000);

    return BudgetsOverviewResponseSchema.parse({
      period,
      currentMonth,
      isCurrentMonth,
      computedAt: now,
      alertPolicy: { thresholdsBps: ALERT_THRESHOLDS_BPS },
      overview,
      summary: {
        ...overview,
        overallUtilizationBps,
        expectedUtilizationBps,
        daysElapsed,
        daysInMonth,
        onTrackCount: effectiveItems.filter((item) => item.state === "under").length,
        approachingCount: effectiveItems.filter((item) => item.state === "approaching").length,
        reachedCount: effectiveItems.filter((item) => item.state === "reached").length
      },
      chartItems,
      trend,
      items
    });
  }

  upsert(userId: string, categoryId: CategoryId, input: UpsertBudget): Promise<Budget> {
    return withTxn(this.db, (tx) => this.upsertInTx(userId, categoryId, input, tx));
  }

  async upsertInTx(
    userId: string,
    categoryId: CategoryId,
    input: UpsertBudget,
    tx: DbTx
  ): Promise<Budget> {
    const category = await this.categories.findActiveById(userId, categoryId, tx);
    if (category === null) throw new EntityNotFoundError("Category");
    if (category.kind !== "expense") throw new CategoryKindMismatchError();

    const before = await this.budgets.findByCategoryId(userId, categoryId, tx);
    const after = await this.budgets.upsert(userId, categoryId, input.limitMinor, tx);

    await this.audit.record(userId, "budget.upsert", after.id, tx, {
      before:
        before === null ? null : { limitMinor: before.limitMinor, isArchived: before.isArchived },
      after: { limitMinor: after.limitMinor, isArchived: after.isArchived }
    });
    return after;
  }

  archive(userId: string, budgetId: BudgetId): Promise<Budget> {
    return withTxn(this.db, (tx) => this.archiveInTx(userId, budgetId, tx));
  }

  async archiveInTx(userId: string, budgetId: BudgetId, tx: DbTx): Promise<Budget> {
    const archived = await this.budgets.archive(userId, budgetId, tx);
    if (archived === null) throw new EntityNotFoundError("Budget");
    await this.audit.record(userId, "budget.archive", budgetId, tx);
    return archived;
  }
}

function groupHistory(
  rows: readonly DailyCategorySpend[]
): ReadonlyMap<string, readonly DailyCategorySpend[]> {
  const grouped = new Map<string, DailyCategorySpend[]>();
  for (const row of rows)
    grouped.set(row.categoryId, [...(grouped.get(row.categoryId) ?? []), row]);
  return grouped;
}

/** A budget's daily history is its whole subtree's, relabelled so pacing sees one category. */
function subtreeHistory(
  forest: CategoryForest,
  historyByCategory: ReadonlyMap<string, readonly DailyCategorySpend[]>,
  categoryId: string
): DailyCategorySpend[] {
  return collectSubtreeIds(forest, categoryId).flatMap((id) =>
    (historyByCategory.get(id) ?? []).map((row) => ({ ...row, categoryId }))
  );
}

/**
 * Effective = configuration active and its category still active (design
 * doc §4.4/§7) -- an archived category makes the budget ineffective without
 * deleting its history, so it drops out of the planned/spent totals. Its
 * spend counts as budgeted only if an effective budget on an ancestor covers
 * it, and otherwise shows up in unbudgetedSpentMinor below.
 *
 * Money totals come from only the top-most effective budgets: their subtrees
 * cannot overlap, and a budget nested under another is a sub-limit of the same
 * money, not more of it. A nested budget still counts in activeBudgetCount.
 */
function buildOverview(
  all: readonly BudgetWithCategory[],
  spendByCategory: ReadonlyMap<string | null, number>,
  rolledUpSpend: ReadonlyMap<string, number>,
  forest: CategoryForest
): BudgetOverview {
  const effective = all.filter((row) => !row.budget.isArchived && !row.category.isArchived);
  const effectiveIds = new Set(effective.map((row) => row.category.id));
  const topMost = effective.filter(
    (row) => !collectAncestorIds(forest, row.category.id).some((id) => effectiveIds.has(id))
  );
  const plannedMinor = topMost.reduce((sum, row) => sum + row.budget.limitMinor, 0);
  const spentInBudgetedCategoriesMinor = topMost.reduce(
    (sum, row) => sum + (rolledUpSpend.get(row.category.id) ?? 0),
    0
  );
  const totalExpenseMinor = [...spendByCategory.values()].reduce((sum, value) => sum + value, 0);

  return {
    plannedMinor,
    spentInBudgetedCategoriesMinor,
    remainingMinor: plannedMinor - spentInBudgetedCategoriesMinor,
    unbudgetedSpentMinor: Math.max(0, totalExpenseMinor - spentInBudgetedCategoriesMinor),
    activeBudgetCount: effective.length
  };
}
