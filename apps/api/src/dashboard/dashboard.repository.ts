import { Inject, Injectable } from "@nestjs/common";
import type { CategoryRollup } from "@treasury-ops/shared";
import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import {
  accounts,
  assetFundings,
  assets,
  assetValuations,
  categories,
  receivableEvents,
  receivables,
  transactions
} from "../common/db/schema/index.js";
import { isActiveAssetFunding } from "../common/db/asset-funding-active.js";

const IST_TIME_ZONE = "Asia/Kolkata";
const INVESTMENT_ROOT_NAMES = new Set(["investment", "investments"]);

export type DailyCashflow = Readonly<{ expenseMinor: number; incomeMinor: number }>;
export type DailyConsumption = Readonly<{ expenseMinor: number }>;
export type AccountDaySpend = Readonly<{ amountMinor: number; txnCount: number }>;
export type LifetimeSpanRow = Readonly<{
  firstTxnAt: Date | null;
  lastTxnAt: Date | null;
  totalTransactions: number;
  activeMonths: number;
  activeYears: number;
}>;
export type LifetimeMonthlyCategoryRow = Readonly<{
  month: string;
  categoryId: string | null;
  type: "income" | "expense";
  isAssetFunding: boolean;
  amountMinor: number;
  maxAmountMinor: number;
  txnCount: number;
  firstAt: Date | null;
  lastAt: Date | null;
}>;
export type LifetimeBiggestExpenseRow = Readonly<{
  description: string;
  categoryId: string | null;
  amountMinor: number;
  occurredAt: Date;
}>;

@Injectable()
export class DashboardRepository {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb) {}

  /**
   * Resolves all category IDs belonging to an "Investment" / "Investments"
   * root category (including any child categories beneath it) so SIP/FD/MF
   * transactions tagged with an Investment category count as invested rather
   * than consumption spending.
   */
  async investmentCategoryIds(userId: string): Promise<string[]> {
    const rows = await this.db
      .select({
        id: categories.id,
        name: categories.name,
        parentId: categories.parentId
      })
      .from(categories)
      .where(eq(categories.userId, userId));

    const investmentIds = new Set<string>();
    for (const row of rows) {
      if (row.parentId === null && INVESTMENT_ROOT_NAMES.has(row.name.trim().toLowerCase())) {
        investmentIds.add(row.id);
      }
    }
    if (investmentIds.size === 0) return [];

    // Include any descendant categories under an Investment root.
    let added = true;
    while (added) {
      added = false;
      for (const row of rows) {
        if (
          row.parentId !== null &&
          investmentIds.has(row.parentId) &&
          !investmentIds.has(row.id)
        ) {
          investmentIds.add(row.id);
          added = true;
        }
      }
    }
    return [...investmentIds];
  }

  /**
   * Daily expense/income totals for `[from, to]`, keyed by IST calendar day
   * ("YYYY-MM-DD") -- the live, day-grained sibling of
   * MonthlyRollupRepository's month bucketing, for ranges shorter than a
   * month where the cached monthly rollup is too coarse.
   */
  async cashflowDaily(userId: string, from: Date, to: Date): Promise<Map<string, DailyCashflow>> {
    const istDay = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM-DD')`;
    // Deliberately unfiltered by purpose/asset-funding, like
    // MonthlyRollupRepository's totalExpenseMinor/totalIncomeMinor: this
    // feeds getCashflow's short-range branch, whose long-range branch reads
    // those same raw monthly-rollup totals -- switching chart ranges must
    // not change what counts as cashflow. `consumptionDaily` below is the
    // spend-classification sibling.
    const rows = await this.db
      .select({
        day: istDay,
        expenseMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amountMinor} else 0 end), 0)::bigint`,
        incomeMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amountMinor} else 0 end), 0)::bigint`
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.status, "posted"),
          gte(transactions.occurredAt, from),
          lte(transactions.occurredAt, to)
        )
      )
      // Group by column position (1), not by re-embedding `istDay` a second
      // time: each embedding binds its own copy of IST_TIME_ZONE as a
      // separate query parameter, and Postgres's GROUP BY validity check
      // compares parameter nodes by identity, not by bound value -- two
      // textually-identical `to_char(...)` expressions with different
      // parameter ids are *not* recognized as the same grouping expression,
      // so `.groupBy(istDay)` here errors with "must appear in the GROUP BY
      // clause" even though the two expressions are semantically identical.
      .groupBy(sql`1`);

    return new Map(
      rows.map((row) => [
        row.day,
        { expenseMinor: Number(row.expenseMinor), incomeMinor: Number(row.incomeMinor) }
      ])
    );
  }

  /** Daily consumption totals exclude transfer legs, active asset fundings, and Investment-category outflows. */
  async consumptionDaily(
    userId: string,
    from: Date,
    to: Date
  ): Promise<Map<string, DailyConsumption>> {
    const investmentIds = await this.investmentCategoryIds(userId);
    const notInvestmentCat =
      investmentIds.length === 0
        ? sql`true`
        : sql`(${transactions.categoryId} is null or ${transactions.categoryId} not in (${sql.join(
            investmentIds.map((id) => sql`${id}`),
            sql`, `
          )}))`;
    const istDay = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM-DD')`;
    const rows = await this.db
      .select({
        day: istDay,
        expenseMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' and ${transactions.transferGroupId} is null and ${assetFundings.id} is null and ${notInvestmentCat} then ${transactions.amountMinor} else 0 end), 0)::bigint`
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
          eq(transactions.purpose, "ordinary"),
          gte(transactions.occurredAt, from),
          lte(transactions.occurredAt, to)
        )
      )
      .groupBy(sql`1`);
    return new Map(rows.map((row) => [row.day, { expenseMinor: Number(row.expenseMinor) }]));
  }

  /**
   * Category totals for `[from, to]` -- the live, arbitrary-date-range
   * sibling of MonthlyRollupRepository's byCategory query (which is bound
   * to one calendar month). Excludes Investment-category outflows from
   * consumption spend so SIP/investment transactions don't appear in Top
   * spending or Spend mix.
   */
  async categoryTotals(userId: string, from: Date, to: Date): Promise<CategoryRollup[]> {
    const investmentIds = await this.investmentCategoryIds(userId);
    const notInvestmentCat =
      investmentIds.length === 0
        ? sql`true`
        : sql`(${transactions.categoryId} is null or ${transactions.categoryId} not in (${sql.join(
            investmentIds.map((id) => sql`${id}`),
            sql`, `
          )}))`;
    const rows = await this.db
      .select({
        categoryId: transactions.categoryId,
        spentMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' and ${transactions.transferGroupId} is null and ${assetFundings.id} is null and ${notInvestmentCat} then ${transactions.amountMinor} else 0 end), 0)::bigint`,
        incomeMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amountMinor} else 0 end), 0)::bigint`,
        txnCount: sql<number>`count(*) filter (where ${transactions.type} = 'income' or (${transactions.type} = 'expense' and ${transactions.transferGroupId} is null and ${assetFundings.id} is null and ${notInvestmentCat}))::int`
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
          eq(transactions.purpose, "ordinary"),
          gte(transactions.occurredAt, from),
          lte(transactions.occurredAt, to)
        )
      )
      .groupBy(transactions.categoryId);

    return rows.map((row) => ({
      ...(row.categoryId === null ? {} : { categoryId: row.categoryId }),
      spentMinor: Number(row.spentMinor),
      incomeMinor: Number(row.incomeMinor),
      txnCount: row.txnCount
    }));
  }

  /**
   * Historical account balances as of an instant, summed across every
   * account that existed by then -- opening balance + every transaction's
   * signed delta up to `asOf`, regardless of the transaction's current
   * status (mirrors BalanceVerifyRepository.sumDeltasByAccount: a reversal
   * never removes the original's contribution, it adds an opposite-signed
   * row of its own, so both must be summed to reconstruct history).
   */
  async accountsBalanceMinorAsOf(userId: string, asOf: Date): Promise<number> {
    const accountRows = await this.db
      .select({ id: accounts.id, openingBalanceMinor: accounts.openingBalanceMinor })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), lte(accounts.createdAt, asOf)));
    if (accountRows.length === 0) return 0;

    const accountIds = accountRows.map((row) => row.id);
    const deltaRows = await this.db
      .select({
        accountId: transactions.accountId,
        deltaMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amountMinor} else -${transactions.amountMinor} end), 0)::bigint`
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          inArray(transactions.accountId, accountIds),
          lte(transactions.occurredAt, asOf)
        )
      )
      .groupBy(transactions.accountId);
    const deltaByAccount = new Map(deltaRows.map((row) => [row.accountId, Number(row.deltaMinor)]));

    return accountRows.reduce(
      (sum, account) => sum + account.openingBalanceMinor + (deltaByAccount.get(account.id) ?? 0),
      0
    );
  }

  /**
   * Historical asset value as of an instant, summed across every asset that
   * existed by then -- the latest valuation with `valuedAt <= asOf` per
   * asset (same in-memory-dedupe-over-one-ordered-query pattern as
   * ValuationRepository.findLatestForAssets, bounded to the past).
   */
  async assetsValueMinorAsOf(userId: string, asOf: Date): Promise<number> {
    // Once a legacy `loan_receivable` asset has been backfilled into the
    // receivables sub-ledger (plan doc §13), its historical value comes from
    // `receivablesOutstandingMinorAsOf` instead -- excluded here so a
    // migrated asset is never counted twice.
    const assetRows = await this.db
      .select({ id: assets.id })
      .from(assets)
      .where(
        and(
          eq(assets.userId, userId),
          lte(assets.openedAt, asOf),
          sql`not exists (select 1 from ${receivables} where ${receivables.legacyAssetId} = ${assets.id})`
        )
      );
    if (assetRows.length === 0) return 0;

    const assetIds = assetRows.map((row) => row.id);
    const valuationRows = await this.db
      .selectDistinctOn([assetValuations.assetId], {
        assetId: assetValuations.assetId,
        valueMinor: assetValuations.valueMinor
      })
      .from(assetValuations)
      .where(
        and(
          eq(assetValuations.userId, userId),
          inArray(assetValuations.assetId, assetIds),
          lte(assetValuations.valuedAt, asOf)
        )
      )
      .orderBy(assetValuations.assetId, desc(assetValuations.valuedAt), desc(assetValuations.id));

    const latest = new Map<string, number>();
    for (const row of valuationRows) {
      if (latest.has(row.assetId)) continue;
      latest.set(row.assetId, row.valueMinor);
    }
    return [...latest.values()].reduce((sum, value) => sum + value, 0);
  }

  /**
   * Historical receivables outstanding as of an instant -- effective-signed
   * events (plan doc §8): a transactionless (opening-balance/correction/
   * legacy) event contributes from its own `occurredAt`; a transaction-backed
   * event contributes from `occurredAt` until its linked transaction's
   * reversal `occurredAt`, if any, has passed `asOf`.
   */
  async receivablesOutstandingMinorAsOf(userId: string, asOf: Date): Promise<number> {
    const reversalTxn = alias(transactions, "reversal_txn");
    const increaseKinds = sql`${receivableEvents.kind} in ('opening', 'correction_increase', 'legacy_increase')`;
    const decreaseKinds = sql`${receivableEvents.kind} in ('repayment', 'correction_decrease', 'legacy_decrease')`;
    const effectiveAtAsOf = sql`(${receivableEvents.transactionId} is null or ${reversalTxn.id} is null or ${reversalTxn.occurredAt} > ${asOf})`;

    const [row] = await this.db
      .select({
        outstandingMinor: sql<string>`coalesce(sum(case
          when ${effectiveAtAsOf} and ${increaseKinds} then ${receivableEvents.amountMinor}
          when ${effectiveAtAsOf} and ${decreaseKinds} then -${receivableEvents.amountMinor}
          else 0 end), 0)::bigint`
      })
      .from(receivableEvents)
      .leftJoin(transactions, eq(receivableEvents.transactionId, transactions.id))
      .leftJoin(reversalTxn, eq(transactions.reversedBy, reversalTxn.id))
      .where(and(eq(receivableEvents.userId, userId), lte(receivableEvents.occurredAt, asOf)));

    return row === undefined ? 0 : Number(row.outstandingMinor);
  }

  /**
   * Non-funded posted ordinary expense transactions tagged under an
   * Investment category, grouped by IST calendar month ("YYYY-MM").
   * Strictly excludes transactions that already have an active asset_funding
   * row so invested totals never double-count.
   */
  async categoryInvestedByMonth(
    userId: string,
    from: Date,
    to: Date
  ): Promise<Map<string, number>> {
    const investmentIds = await this.investmentCategoryIds(userId);
    if (investmentIds.length === 0) return new Map();

    const istMonth = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM')`;
    const rows = await this.db
      .select({
        month: istMonth,
        investedMinor: sql<string>`coalesce(sum(${transactions.amountMinor}), 0)::bigint`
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
          eq(transactions.purpose, "ordinary"),
          eq(transactions.type, "expense"),
          sql`${transactions.transferGroupId} is null`,
          sql`${assetFundings.id} is null`,
          inArray(transactions.categoryId, investmentIds),
          gte(transactions.occurredAt, from),
          lte(transactions.occurredAt, to)
        )
      )
      .groupBy(sql`1`);
    return new Map(rows.map((row) => [row.month, Number(row.investedMinor)]));
  }

  /**
   * Active `asset_fundings` totals for `[from, to]`, grouped by IST calendar
   * month ("YYYY-MM").
   */
  async assetFundingInvestedByMonth(
    userId: string,
    from: Date,
    to: Date
  ): Promise<Map<string, number>> {
    const istMonth = sql<string>`to_char(${assetFundings.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM')`;
    const fundingRows = await this.db
      .select({
        month: istMonth,
        investedMinor: sql<string>`coalesce(sum(${assetFundings.amountMinor}), 0)::bigint`
      })
      .from(assetFundings)
      .innerJoin(
        transactions,
        and(eq(transactions.userId, userId), eq(transactions.id, assetFundings.transactionId))
      )
      .where(
        and(
          eq(assetFundings.userId, userId),
          isActiveAssetFunding(),
          gte(assetFundings.occurredAt, from),
          lte(assetFundings.occurredAt, to)
        )
      )
      .groupBy(sql`1`);

    const totals = new Map<string, number>();
    for (const row of fundingRows) {
      totals.set(row.month, Number(row.investedMinor));
    }
    return totals;
  }

  /**
   * Total monthly investments for `[from, to]`, grouped by IST calendar month
   * ("YYYY-MM"): active `asset_fundings` plus non-funded Investment-category
   * expenses (deduplicated so a funded investment transaction is counted once).
   */
  async investedByMonth(userId: string, from: Date, to: Date): Promise<Map<string, number>> {
    const [fundingMap, categoryMap] = await Promise.all([
      this.assetFundingInvestedByMonth(userId, from, to),
      this.categoryInvestedByMonth(userId, from, to)
    ]);

    const totals = new Map<string, number>(categoryMap);
    for (const [month, amountMinor] of fundingMap) {
      totals.set(month, (totals.get(month) ?? 0) + amountMinor);
    }
    return totals;
  }

  /**
   * Daily consumption spend per account for `[from, to]`, keyed by
   * `accountId -> YYYY-MM-DD -> { amountMinor, txnCount }`.
   */
  async accountSpendDaily(
    userId: string,
    accountIds: readonly string[],
    from: Date,
    to: Date
  ): Promise<Map<string, Map<string, AccountDaySpend>>> {
    if (accountIds.length === 0) return new Map();
    const istDay = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM-DD')`;
    const rows = await this.db
      .select({
        accountId: transactions.accountId,
        day: istDay,
        amountMinor: sql<string>`coalesce(sum(${transactions.amountMinor}), 0)::bigint`,
        txnCount: sql<number>`count(*)::int`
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
          inArray(transactions.accountId, [...accountIds]),
          eq(transactions.status, "posted"),
          eq(transactions.purpose, "ordinary"),
          eq(transactions.type, "expense"),
          sql`${transactions.transferGroupId} is null`,
          sql`${assetFundings.id} is null`,
          gte(transactions.occurredAt, from),
          lte(transactions.occurredAt, to)
        )
      )
      .groupBy(transactions.accountId, sql`2`);

    const byAccount = new Map<string, Map<string, AccountDaySpend>>();
    for (const row of rows) {
      let dayMap = byAccount.get(row.accountId);
      if (dayMap === undefined) {
        dayMap = new Map();
        byAccount.set(row.accountId, dayMap);
      }
      dayMap.set(row.day, { amountMinor: Number(row.amountMinor), txnCount: row.txnCount });
    }
    return byAccount;
  }

  /**
   * Monthly consumption spend per account for `[from, to]`, keyed by
   * `accountId -> YYYY-MM -> amountMinor`.
   */
  async accountSpendMonthly(
    userId: string,
    accountIds: readonly string[],
    from: Date,
    to: Date
  ): Promise<Map<string, Map<string, number>>> {
    if (accountIds.length === 0) return new Map();
    const istMonth = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM')`;
    const rows = await this.db
      .select({
        accountId: transactions.accountId,
        month: istMonth,
        amountMinor: sql<string>`coalesce(sum(${transactions.amountMinor}), 0)::bigint`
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
          inArray(transactions.accountId, [...accountIds]),
          eq(transactions.status, "posted"),
          eq(transactions.purpose, "ordinary"),
          eq(transactions.type, "expense"),
          sql`${transactions.transferGroupId} is null`,
          sql`${assetFundings.id} is null`,
          gte(transactions.occurredAt, from),
          lte(transactions.occurredAt, to)
        )
      )
      .groupBy(transactions.accountId, sql`2`);

    const byAccount = new Map<string, Map<string, number>>();
    for (const row of rows) {
      let monthMap = byAccount.get(row.accountId);
      if (monthMap === undefined) {
        monthMap = new Map();
        byAccount.set(row.accountId, monthMap);
      }
      monthMap.set(row.month, Number(row.amountMinor));
    }
    return byAccount;
  }

  /**
   * Overall lifetime date span and activity counts across posted, ordinary,
   * non-transfer transactions for the user.
   */
  async lifetimeSpan(userId: string): Promise<LifetimeSpanRow> {
    const istMonth = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM')`;
    const istYear = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY')`;
    const [row] = await this.db
      .select({
        firstTxnAt: sql<Date | null>`min(${transactions.occurredAt})`,
        lastTxnAt: sql<Date | null>`max(${transactions.occurredAt})`,
        totalTransactions: sql<number>`count(*)::int`,
        activeMonths: sql<number>`count(distinct ${istMonth})::int`,
        activeYears: sql<number>`count(distinct ${istYear})::int`
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.status, "posted"),
          eq(transactions.purpose, "ordinary"),
          sql`${transactions.transferGroupId} is null`
        )
      );

    if (row === undefined) {
      return {
        firstTxnAt: null,
        lastTxnAt: null,
        totalTransactions: 0,
        activeMonths: 0,
        activeYears: 0
      };
    }

    return {
      firstTxnAt: row.firstTxnAt === null ? null : new Date(row.firstTxnAt),
      lastTxnAt: row.lastTxnAt === null ? null : new Date(row.lastTxnAt),
      totalTransactions: row.totalTransactions,
      activeMonths: row.activeMonths,
      activeYears: row.activeYears
    };
  }

  /**
   * All-time monthly aggregates grouped by (IST month, categoryId, type, isAssetFunding)
   * across posted, ordinary, non-transfer transactions.
   */
  async lifetimeMonthlyByCategory(userId: string): Promise<LifetimeMonthlyCategoryRow[]> {
    const istMonth = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM')`;
    const isFunding = sql<boolean>`(${assetFundings.id} is not null)`;
    const rows = await this.db
      .select({
        month: istMonth,
        categoryId: transactions.categoryId,
        type: transactions.type,
        isAssetFunding: isFunding,
        amountMinor: sql<string>`coalesce(sum(${transactions.amountMinor}), 0)::bigint`,
        maxAmountMinor: sql<string>`coalesce(max(${transactions.amountMinor}), 0)::bigint`,
        txnCount: sql<number>`count(*)::int`,
        firstAt: sql<Date | null>`min(${transactions.occurredAt})`,
        lastAt: sql<Date | null>`max(${transactions.occurredAt})`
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
          eq(transactions.purpose, "ordinary"),
          sql`${transactions.transferGroupId} is null`
        )
      )
      .groupBy(sql`1`, transactions.categoryId, transactions.type, sql`4`);

    return rows.map((row) => ({
      month: row.month,
      categoryId: row.categoryId,
      type: row.type,
      isAssetFunding: Boolean(row.isAssetFunding),
      amountMinor: Number(row.amountMinor),
      maxAmountMinor: Number(row.maxAmountMinor),
      txnCount: row.txnCount,
      firstAt: row.firstAt === null ? null : new Date(row.firstAt),
      lastAt: row.lastAt === null ? null : new Date(row.lastAt)
    }));
  }

  /**
   * Largest single consumption expense of all time (excluding transfers,
   * active asset fundings, and Investment-category outflows).
   */
  async lifetimeBiggestExpense(userId: string): Promise<LifetimeBiggestExpenseRow | null> {
    const investmentIds = await this.investmentCategoryIds(userId);
    const notInvestmentCat =
      investmentIds.length === 0
        ? sql`true`
        : sql`(${transactions.categoryId} is null or ${transactions.categoryId} not in (${sql.join(
            investmentIds.map((id) => sql`${id}`),
            sql`, `
          )}))`;

    const [row] = await this.db
      .select({
        description: transactions.description,
        categoryId: transactions.categoryId,
        amountMinor: transactions.amountMinor,
        occurredAt: transactions.occurredAt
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
          eq(transactions.purpose, "ordinary"),
          eq(transactions.type, "expense"),
          sql`${transactions.transferGroupId} is null`,
          sql`${assetFundings.id} is null`,
          notInvestmentCat
        )
      )
      .orderBy(desc(transactions.amountMinor))
      .limit(1);

    if (row === undefined) return null;
    return {
      description: row.description,
      categoryId: row.categoryId,
      amountMinor: row.amountMinor,
      occurredAt: row.occurredAt
    };
  }
}
