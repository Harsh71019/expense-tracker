import { Inject, Injectable } from "@nestjs/common";
import {
  ExportPreviewSchema,
  MonthSchema,
  QuickPresetsResponseSchema,
  TransactionInsightsSchema,
  TransactionOverviewSchema,
  TransactionSchema,
  buildCategoryForest,
  buildCategoryRollupNodes,
  collectSubtreeIds,
  parseSafeIntegerMinor,
  type CreditCardBillId,
  type CreateTransaction,
  type ExportPreview,
  type ImportBatchId,
  type ListTransactionsQuery,
  type Month,
  type ParsedRow,
  type QuickPresetItem,
  type QuickPresetsResponse,
  type Transaction,
  type TransactionFilters,
  type TransactionInsights,
  type TransactionOverview,
  type TransactionOverviewRange,
  type TransactionPage,
  type TransactionSource,
  type TransactionType,
  type UpdateTransaction
} from "@treasury-ops/shared";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  max,
  min,
  sql,
  type SQL
} from "drizzle-orm";
import { z } from "zod";

import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import {
  accounts,
  assetFundings,
  categories,
  recurringReconciliations,
  transactions
} from "../common/db/schema/index.js";
import { isActiveAssetFunding } from "../common/db/asset-funding-active.js";
import { stripNulls } from "../common/db/strip-nulls.js";
import type { DbTx } from "../common/db/db-txn.js";
import {
  addDaysUtc,
  addMonthsInIST,
  istCalendarDateStartUtc,
  istMonthBounds,
  listISTMonthDayKeys,
  toISTCalendarDate,
  toISTMonth
} from "../common/time/ist.js";
import { decodeCursorPayload, encodeCursorPayload } from "../common/pagination/cursor.js";
import { normalizeTransactionText } from "../common/transaction-text/normalize-transaction-text.js";

const CursorPayloadSchema = z.object({
  occurredAt: z.string().datetime(),
  amountMinor: z.number().int().optional(),
  id: z.string().uuid()
});
const IST_TIME_ZONE = "Asia/Kolkata";

// Internal classification only -- never accepted from a public
// CreateTransaction request body. Mirrors the `transaction_purpose` Postgres
// enum (schema/enums.ts); kept as a plain union here rather than imported
// from Drizzle since nothing else needs the pgEnum column-builder type.
export type TransactionPurpose = "ordinary" | "receivable_principal";

export type ReconciliationCandidateQuery = Readonly<{
  accountId: string;
  from: Date;
  toExclusive: Date;
  types: readonly TransactionType[];
  amountMinors: readonly number[];
  limit: number;
}>;

export type ReconciliationCandidateResult = Readonly<{
  items: readonly Transaction[];
  limitHit: boolean;
}>;

@Injectable()
export class TransactionRepository {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb) {}

  async create(
    userId: string,
    input: CreateTransaction,
    idempotencyKey: string | undefined,
    tx: DbTx,
    transferGroupId?: string,
    source: TransactionSource = "manual",
    billId?: CreditCardBillId,
    recurringRuleId?: string,
    purpose: TransactionPurpose = "ordinary"
  ): Promise<Transaction> {
    const now = new Date();
    const [row] = await tx
      .insert(transactions)
      .values({
        userId,
        accountId: input.accountId,
        categoryId: input.categoryId ?? null,
        type: input.type,
        amountMinor: input.amountMinor,
        currency: "INR",
        occurredAt: input.occurredAt,
        description: input.description,
        tags: input.tags,
        source,
        status: "posted",
        purpose,
        idempotencyKey: idempotencyKey ?? null,
        transferGroupId: transferGroupId ?? null,
        billId: billId ?? null,
        recurringRuleId: recurringRuleId ?? null,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    if (row === undefined) throw new Error("Transaction insert did not return a row.");
    return toTransaction(row);
  }

  /**
   * Reclassifies an already-posted, unlinked transaction's internal purpose
   * (used only by `link_existing` receivable repayments -- see plan doc
   * §10.4). Never changes any monetary field. Guarded the same way
   * `attachToTransferGroup` is: posted only, so a reversed/reversal
   * transaction can't be silently reclassified after the fact.
   */
  async reclassifyPurpose(
    userId: string,
    transactionId: string,
    purpose: TransactionPurpose,
    tx: DbTx
  ): Promise<Transaction | null> {
    const [row] = await tx
      .update(transactions)
      .set({ purpose, updatedAt: new Date() })
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.userId, userId),
          eq(transactions.status, "posted")
        )
      )
      .returning();
    return row === undefined ? null : toTransaction(row);
  }

  /**
   * Worker-only discovery for reconciliation recovery. This is intentionally
   * a `system*` method because it scans across tenants; each returned row
   * carries its owning userId, and every subsequent read/write is routed
   * through tenant-scoped reconciliation methods.
   */
  async systemFindRecentUnreconciledApiTransactions(
    occurredSince: Date,
    limit: number
  ): Promise<Transaction[]> {
    const rows = await this.db
      .select({ transaction: transactions })
      .from(transactions)
      .leftJoin(
        recurringReconciliations,
        eq(recurringReconciliations.incomingTransactionId, transactions.id)
      )
      .where(
        and(
          eq(transactions.source, "api"),
          eq(transactions.status, "posted"),
          gte(transactions.occurredAt, occurredSince),
          isNull(transactions.recurringRuleId),
          isNull(recurringReconciliations.id)
        )
      )
      .orderBy(desc(transactions.occurredAt), desc(transactions.id))
      .limit(limit);
    return rows.map((row) => toTransaction(row.transaction));
  }

  private async subtreeIds(userId: string, categoryId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: categories.id, parentId: categories.parentId })
      .from(categories)
      .where(eq(categories.userId, userId));
    return collectSubtreeIds(buildCategoryForest(rows), categoryId);
  }

  private async buildFilterConditions(userId: string, filters: TransactionFilters): Promise<SQL[]> {
    const conditions: SQL[] = [eq(transactions.userId, userId)];
    if (filters.accountId !== undefined) {
      conditions.push(eq(transactions.accountId, filters.accountId));
    }
    if (filters.categoryId !== undefined) {
      conditions.push(
        filters.includeSubcategories === true
          ? inArray(transactions.categoryId, await this.subtreeIds(userId, filters.categoryId))
          : eq(transactions.categoryId, filters.categoryId)
      );
    }
    if (filters.uncategorized === true) conditions.push(isNull(transactions.categoryId));
    if (filters.from !== undefined) conditions.push(gte(transactions.occurredAt, filters.from));
    if (filters.to !== undefined) conditions.push(lte(transactions.occurredAt, filters.to));
    if (filters.amountMinor !== undefined) {
      conditions.push(eq(transactions.amountMinor, filters.amountMinor));
    }
    if (filters.minAmountMinor !== undefined) {
      conditions.push(gte(transactions.amountMinor, filters.minAmountMinor));
    }
    if (filters.maxAmountMinor !== undefined) {
      conditions.push(lte(transactions.amountMinor, filters.maxAmountMinor));
    }
    if (filters.q !== undefined) {
      conditions.push(sql`${transactions.description} ILIKE ${"%" + escapeLike(filters.q) + "%"}`);
    }
    if (filters.tag !== undefined) {
      conditions.push(sql`${filters.tag} = ANY(${transactions.tags})`);
    }
    return conditions;
  }

  private async findManyWithConditions(
    userId: string,
    query: ListTransactionsQuery,
    extraConditions: readonly SQL[]
  ): Promise<TransactionPage> {
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);
    const sort = query.sort ?? "date_desc";
    const conditions = await this.buildFilterConditions(userId, query);
    conditions.push(...extraConditions);
    if (cursor !== null) {
      if (sort === "date_desc") {
        conditions.push(
          sql`(${transactions.occurredAt}, ${transactions.id}) < (${cursor.occurredAt}, ${cursor.id})`
        );
      } else if (sort === "date_asc") {
        conditions.push(
          sql`(${transactions.occurredAt}, ${transactions.id}) > (${cursor.occurredAt}, ${cursor.id})`
        );
      } else if (sort === "amount_desc") {
        conditions.push(
          sql`(${transactions.amountMinor}, ${transactions.occurredAt}, ${transactions.id}) < (${cursor.amountMinor ?? 0}, ${cursor.occurredAt}, ${cursor.id})`
        );
      } else if (sort === "amount_asc") {
        conditions.push(
          sql`(${transactions.amountMinor}, ${transactions.occurredAt}, ${transactions.id}) > (${cursor.amountMinor ?? 0}, ${cursor.occurredAt}, ${cursor.id})`
        );
      }
    }

    const orderBys =
      sort === "date_asc"
        ? [asc(transactions.occurredAt), asc(transactions.id)]
        : sort === "amount_desc"
          ? [desc(transactions.amountMinor), desc(transactions.occurredAt), desc(transactions.id)]
          : sort === "amount_asc"
            ? [asc(transactions.amountMinor), asc(transactions.occurredAt), asc(transactions.id)]
            : [desc(transactions.occurredAt), desc(transactions.id)];

    const rows = await this.db
      .select()
      .from(transactions)
      .where(and(...conditions))
      .orderBy(...orderBys)
      .limit(query.limit + 1);

    const page = rows.slice(0, query.limit);
    const items = page.map(toTransaction);
    const last = items.at(-1);
    const hasMore = rows.length > query.limit;
    const nextCursor = hasMore && last !== undefined ? encodeCursor(last) : null;

    return { items, pageInfo: { nextCursor, hasMore, limit: query.limit } };
  }

  async findMany(userId: string, query: ListTransactionsQuery): Promise<TransactionPage> {
    return this.findManyWithConditions(userId, query, []);
  }

  async findManyPosted(userId: string, query: ListTransactionsQuery): Promise<TransactionPage> {
    return this.findManyWithConditions(userId, query, [eq(transactions.status, "posted")]);
  }

  async summarizePosted(userId: string, filters: TransactionFilters): Promise<ExportPreview> {
    const conditions = await this.buildFilterConditions(userId, filters);
    conditions.push(eq(transactions.status, "posted"));

    const [row] = await this.db
      .select({
        rowCount: sql<string>`count(*)::bigint`,
        earliestOccurredAt: min(transactions.occurredAt),
        latestOccurredAt: max(transactions.occurredAt),
        totalInflowMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amountMinor} else 0 end), 0)::bigint`,
        totalOutflowMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amountMinor} else 0 end), 0)::bigint`
      })
      .from(transactions)
      .where(and(...conditions));

    return ExportPreviewSchema.parse({
      rowCount: parseSafeIntegerMinor(row?.rowCount ?? 0),
      earliestOccurredAt: row?.earliestOccurredAt ?? null,
      latestOccurredAt: row?.latestOccurredAt ?? null,
      totalInflowMinor: parseSafeIntegerMinor(row?.totalInflowMinor ?? 0),
      totalOutflowMinor: parseSafeIntegerMinor(row?.totalOutflowMinor ?? 0)
    });
  }

  /**
   * A compact, live read model for the transaction page. Counts represent
   * logical ledger entries: the two legs of one transfer share a group id
   * and count once, while reversals remain separate append-only activity.
   * Spending rankings exclude transfers and non-posted rows so moving money
   * between owned accounts cannot become a user's "largest expense".
   */
  async getInsights(userId: string, month: Month): Promise<TransactionInsights> {
    const { start, end } = istMonthBounds(month);
    const monthlyWhere = and(
      eq(transactions.userId, userId),
      gte(transactions.occurredAt, start),
      lt(transactions.occurredAt, end)
    );
    const postedExpenseWhere = and(
      monthlyWhere,
      eq(transactions.status, "posted"),
      eq(transactions.type, "expense"),
      eq(transactions.purpose, "ordinary"),
      isNull(transactions.transferGroupId)
    );
    const logicalTransactionId = sql<string>`coalesce(${transactions.transferGroupId}::text, ${transactions.id}::text)`;
    const istDay = sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM-DD')`;
    const spentTotal = sql<string>`sum(${transactions.amountMinor})::bigint`;

    const [monthlyRows, dailyRows, highestRows, categorySpendRows, categoryRows, lifetimeRows] =
      await Promise.all([
        this.db
          .select({
            transactionCount: sql<string>`count(distinct ${logicalTransactionId})::bigint`
          })
          .from(transactions)
          .where(monthlyWhere),
        this.db
          .select({
            date: istDay,
            transactionCount: sql<string>`count(distinct ${logicalTransactionId})::bigint`
          })
          .from(transactions)
          .where(monthlyWhere)
          .groupBy(sql`1`)
          .orderBy(sql`1`),
        this.db
          .select({
            id: transactions.id,
            description: transactions.description,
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
          .where(and(postedExpenseWhere, isNull(assetFundings.id)))
          .orderBy(
            desc(transactions.amountMinor),
            desc(transactions.occurredAt),
            desc(transactions.id)
          )
          .limit(1),
        this.db
          .select({
            categoryId: transactions.categoryId,
            amountMinor: spentTotal,
            transactionCount: sql<string>`count(*)::bigint`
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
          .where(and(postedExpenseWhere, isNull(assetFundings.id)))
          .groupBy(transactions.categoryId),
        // Archived too: their historical spend must keep rolling up to a parent.
        this.db
          .select({
            id: categories.id,
            parentId: categories.parentId,
            name: categories.name,
            color: categories.color,
            icon: categories.icon,
            isArchived: categories.isArchived
          })
          .from(categories)
          .where(eq(categories.userId, userId)),
        this.db
          .select({
            transactionCount: sql<string>`count(distinct ${logicalTransactionId})::bigint`
          })
          .from(transactions)
          .where(eq(transactions.userId, userId))
      ]);

    const dailyByDate = new Map(
      dailyRows.map((row) => [row.date, parseSafeIntegerMinor(row.transactionCount)])
    );
    const highest = highestRows[0];
    const topCategory = buildCategoryRollupNodes(
      categoryRows,
      categorySpendRows.map((row) => ({
        categoryId: row.categoryId,
        spentMinor: parseSafeIntegerMinor(row.amountMinor),
        incomeMinor: 0,
        txnCount: parseSafeIntegerMinor(row.transactionCount)
      }))
    ).find((node) => node.depth === 0);

    return TransactionInsightsSchema.parse({
      month,
      monthlyTransactionCount: parseSafeIntegerMinor(monthlyRows[0]?.transactionCount ?? 0),
      dailyActivity: listISTMonthDayKeys(month).map((date) => ({
        date,
        transactionCount: dailyByDate.get(date) ?? 0
      })),
      highestExpense:
        highest === undefined
          ? null
          : {
              id: highest.id,
              description: highest.description,
              amountMinor: highest.amountMinor,
              occurredAt: highest.occurredAt
            },
      topSpendingCategory:
        topCategory === undefined
          ? null
          : {
              ...(topCategory.categoryId === undefined
                ? {}
                : { categoryId: topCategory.categoryId }),
              name: topCategory.name,
              ...(topCategory.color === undefined ? {} : { color: topCategory.color }),
              ...(topCategory.icon === undefined ? {} : { icon: topCategory.icon }),
              amountMinor: topCategory.totalSpentMinor,
              transactionCount: topCategory.totalTxnCount
            },
      lifetimeTransactionCount: parseSafeIntegerMinor(lifetimeRows[0]?.transactionCount ?? 0)
    });
  }

  async getOverview(
    userId: string,
    range: TransactionOverviewRange,
    now = new Date()
  ): Promise<TransactionOverview> {
    const today = istCalendarDateStartUtc(now);
    const toExclusive = addDaysUtc(today, 1);
    const bucket: "day" | "month" = range === "1y" ? "month" : "day";
    const from =
      range === "30d"
        ? addDaysUtc(today, -29)
        : range === "90d"
          ? addDaysUtc(today, -89)
          : addMonthsInIST(istMonthBounds(MonthSchema.parse(toISTMonth(now))).start, -11);

    const periods: string[] = [];
    if (bucket === "day") {
      for (let cursor = from; cursor < toExclusive; cursor = addDaysUtc(cursor, 1)) {
        periods.push(toISTCalendarDate(cursor));
      }
    } else {
      for (let cursor = from; cursor < toExclusive; cursor = addMonthsInIST(cursor, 1)) {
        periods.push(`${toISTMonth(cursor)}-01`);
      }
    }

    const windowWhere = and(
      eq(transactions.userId, userId),
      gte(transactions.occurredAt, from),
      lt(transactions.occurredAt, toExclusive)
    );
    const postedOrdinaryWhere = and(
      windowWhere,
      eq(transactions.status, "posted"),
      eq(transactions.purpose, "ordinary"),
      isNull(transactions.transferGroupId)
    );
    const postedExpenseWhere = and(postedOrdinaryWhere, eq(transactions.type, "expense"));
    const logicalTransactionId = sql<string>`coalesce(${transactions.transferGroupId}::text, ${transactions.id}::text)`;
    const periodExpr =
      bucket === "day"
        ? sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM-DD')`
        : sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM-01')`;
    const spentTotal = sql<string>`sum(${transactions.amountMinor})::bigint`;

    const [
      summaryRows,
      flowTotalsRows,
      seriesRows,
      highestRows,
      categorySpendRows,
      categoryRows,
      lifetimeRows
    ] = await Promise.all([
      this.db
        .select({
          transactionCount: sql<string>`count(distinct ${logicalTransactionId})::bigint`,
          uncategorizedCount: sql<string>`count(*) filter (where ${transactions.status} = 'posted' and ${transactions.purpose} = 'ordinary' and ${transactions.transferGroupId} is null and ${transactions.categoryId} is null)::bigint`
        })
        .from(transactions)
        .where(windowWhere),
      this.db
        .select({
          inflowMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amountMinor} else 0 end), 0)::bigint`,
          outflowMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amountMinor} else 0 end), 0)::bigint`,
          expenseCount: sql<string>`count(*) filter (where ${transactions.type} = 'expense')::bigint`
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
        .where(and(postedOrdinaryWhere, isNull(assetFundings.id))),
      this.db
        .select({
          period: periodExpr,
          inflowMinor: sql<string>`coalesce(sum(case when ${transactions.status} = 'posted' and ${transactions.purpose} = 'ordinary' and ${transactions.transferGroupId} is null and ${transactions.type} = 'income' and ${assetFundings.id} is null then ${transactions.amountMinor} else 0 end), 0)::bigint`,
          outflowMinor: sql<string>`coalesce(sum(case when ${transactions.status} = 'posted' and ${transactions.purpose} = 'ordinary' and ${transactions.transferGroupId} is null and ${transactions.type} = 'expense' and ${assetFundings.id} is null then ${transactions.amountMinor} else 0 end), 0)::bigint`,
          transactionCount: sql<string>`count(distinct ${logicalTransactionId})::bigint`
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
        .where(windowWhere)
        .groupBy(sql`1`)
        .orderBy(sql`1`),
      this.db
        .select({
          id: transactions.id,
          description: transactions.description,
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
        .where(and(postedExpenseWhere, isNull(assetFundings.id)))
        .orderBy(
          desc(transactions.amountMinor),
          desc(transactions.occurredAt),
          desc(transactions.id)
        )
        .limit(1),
      this.db
        .select({
          categoryId: transactions.categoryId,
          amountMinor: spentTotal,
          transactionCount: sql<string>`count(*)::bigint`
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
        .where(and(postedExpenseWhere, isNull(assetFundings.id)))
        .groupBy(transactions.categoryId),
      this.db
        .select({
          id: categories.id,
          parentId: categories.parentId,
          name: categories.name,
          color: categories.color,
          icon: categories.icon,
          isArchived: categories.isArchived
        })
        .from(categories)
        .where(eq(categories.userId, userId)),
      this.db
        .select({
          transactionCount: sql<string>`count(distinct ${logicalTransactionId})::bigint`
        })
        .from(transactions)
        .where(eq(transactions.userId, userId))
    ]);

    const seriesByPeriod = new Map(
      seriesRows.map((row) => [
        row.period,
        {
          inflowMinor: parseSafeIntegerMinor(row.inflowMinor),
          outflowMinor: parseSafeIntegerMinor(row.outflowMinor),
          transactionCount: parseSafeIntegerMinor(row.transactionCount)
        }
      ])
    );

    const labelFmt =
      bucket === "day"
        ? new Intl.DateTimeFormat("en-IN", {
            day: "numeric",
            month: "short",
            timeZone: IST_TIME_ZONE
          })
        : new Intl.DateTimeFormat("en-IN", {
            month: "short",
            year: "2-digit",
            timeZone: IST_TIME_ZONE
          });

    const cashflowSeries = periods.map((period) => {
      const point = seriesByPeriod.get(period);
      const label = labelFmt.format(new Date(`${period}T12:00:00+05:30`));
      return {
        period,
        label,
        inflowMinor: point?.inflowMinor ?? 0,
        outflowMinor: point?.outflowMinor ?? 0,
        transactionCount: point?.transactionCount ?? 0
      };
    });

    const inflowMinor = parseSafeIntegerMinor(flowTotalsRows[0]?.inflowMinor ?? 0);
    const outflowMinor = parseSafeIntegerMinor(flowTotalsRows[0]?.outflowMinor ?? 0);
    const expenseCount = parseSafeIntegerMinor(flowTotalsRows[0]?.expenseCount ?? 0);
    const avgExpenseMinor = expenseCount > 0 ? Math.round(outflowMinor / expenseCount) : 0;

    const rootCategories = buildCategoryRollupNodes(
      categoryRows,
      categorySpendRows.map((row) => ({
        categoryId: row.categoryId,
        spentMinor: parseSafeIntegerMinor(row.amountMinor),
        incomeMinor: 0,
        txnCount: parseSafeIntegerMinor(row.transactionCount)
      }))
    )
      .filter((node) => node.depth === 0 && node.totalSpentMinor > 0)
      .slice(0, 5);

    const topCategories = rootCategories.map((node) => ({
      ...(node.categoryId === undefined ? {} : { categoryId: node.categoryId }),
      name: node.name,
      ...(node.color === undefined ? {} : { color: node.color }),
      ...(node.icon === undefined ? {} : { icon: node.icon }),
      amountMinor: node.totalSpentMinor,
      transactionCount: node.totalTxnCount,
      sharePct:
        outflowMinor > 0
          ? Math.min(100, Math.round((node.totalSpentMinor / outflowMinor) * 1000) / 10)
          : 0
    }));

    const highest = highestRows[0];

    return TransactionOverviewSchema.parse({
      range,
      from,
      to: new Date(toExclusive.getTime() - 1),
      bucket,
      summary: {
        transactionCount: parseSafeIntegerMinor(summaryRows[0]?.transactionCount ?? 0),
        inflowMinor,
        outflowMinor,
        netMinor: inflowMinor - outflowMinor,
        uncategorizedCount: parseSafeIntegerMinor(summaryRows[0]?.uncategorizedCount ?? 0),
        expenseCount,
        avgExpenseMinor,
        lifetimeTransactionCount: parseSafeIntegerMinor(lifetimeRows[0]?.transactionCount ?? 0)
      },
      cashflowSeries,
      topCategories,
      highestExpense:
        highest === undefined
          ? null
          : {
              id: highest.id,
              description: highest.description,
              amountMinor: highest.amountMinor,
              occurredAt: highest.occurredAt
            }
    });
  }

  async getQuickPresets(userId: string, now = new Date()): Promise<QuickPresetsResponse> {
    const windowStart = new Date(now.getTime() - 90 * 86_400_000);
    const [recentRows, accountRows, categoryRows] = await Promise.all([
      this.db
        .select({
          description: transactions.description,
          type: transactions.type,
          amountMinor: transactions.amountMinor,
          accountId: transactions.accountId,
          categoryId: transactions.categoryId,
          occurredAt: transactions.occurredAt
        })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.status, "posted"),
            eq(transactions.purpose, "ordinary"),
            sql`${transactions.transferGroupId} IS NULL`,
            gte(transactions.occurredAt, windowStart)
          )
        )
        .orderBy(desc(transactions.occurredAt))
        .limit(500),
      this.db
        .select({ id: accounts.id, name: accounts.name, isArchived: accounts.isArchived })
        .from(accounts)
        .where(eq(accounts.userId, userId)),
      this.db
        .select({ id: categories.id, name: categories.name })
        .from(categories)
        .where(eq(categories.userId, userId))
    ]);

    const activeAccountName = new Map(
      accountRows.filter((a) => !a.isArchived).map((a) => [a.id, a.name])
    );
    const categoryName = new Map(categoryRows.map((c) => [c.id, c.name]));

    const grouped = new Map<string, { item: QuickPresetItem; latestMs: number }>();
    for (const row of recentRows) {
      const accountName = activeAccountName.get(row.accountId);
      if (accountName === undefined) continue;
      const trimmed = row.description.trim();
      if (trimmed.length === 0) continue;
      const key = `${row.type}:${trimmed.toLowerCase()}:${row.accountId}:${row.categoryId ?? "none"}`;
      const existing = grouped.get(key);
      if (existing === undefined) {
        grouped.set(key, {
          item: {
            id: key,
            type: row.type,
            description: trimmed,
            amountMinor: row.amountMinor,
            accountId: row.accountId,
            accountName,
            categoryId: row.categoryId,
            categoryName:
              row.categoryId === null ? null : (categoryName.get(row.categoryId) ?? null),
            frequencyCount: 1
          },
          latestMs: row.occurredAt.getTime()
        });
      } else {
        existing.item = {
          ...existing.item,
          frequencyCount: existing.item.frequencyCount + 1
        };
      }
    }

    const presets = [...grouped.values()]
      .sort((a, b) => b.item.frequencyCount - a.item.frequencyCount || b.latestMs - a.latestMs)
      .slice(0, 6)
      .map((entry) => entry.item);

    return QuickPresetsResponseSchema.parse({ presets });
  }

  /**
   * Type-aware legacy v1 lookup: dedupe v1 (`dedupe-hash.ts`) hashed
   * userId|accountId|day|amountMinor|normalizedDescription without the
   * transaction type, so a same-day/same-amount expense and its reversal can
   * legitimately share one stored v1 hash. Returning `{hash, type}` pairs
   * (rather than a bare Set<string>) lets the caller only treat a v1 match as
   * a real duplicate when the incoming row's type also matches — v2 rows
   * never populate this column, so this only ever matches pre-migration data.
   */
  async findExistingDedupeHashes(
    userId: string,
    dedupeHashes: readonly string[]
  ): Promise<Map<string, TransactionType>> {
    if (dedupeHashes.length === 0) return new Map();
    const rows = await this.db
      .select({ dedupeHash: transactions.dedupeHash, type: transactions.type })
      .from(transactions)
      .where(
        and(eq(transactions.userId, userId), inArray(transactions.dedupeHash, [...dedupeHashes]))
      );
    const byHash = new Map<string, TransactionType>();
    for (const row of rows) {
      if (row.dedupeHash !== null) byHash.set(row.dedupeHash, row.type);
    }
    return byHash;
  }

  /**
   * Bulk existence check for the v2 fingerprint (type-aware) — one query for
   * the whole file's fingerprints rather than one round-trip per row.
   */
  async findExistingDedupeFingerprintsV2(
    userId: string,
    dedupeFingerprintsV2: readonly string[]
  ): Promise<Set<string>> {
    if (dedupeFingerprintsV2.length === 0) return new Set();
    const rows = await this.db
      .select({ dedupeFingerprintV2: transactions.dedupeFingerprintV2 })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          inArray(transactions.dedupeFingerprintV2, [...dedupeFingerprintsV2])
        )
      );
    return new Set(
      rows
        .map((row) => row.dedupeFingerprintV2)
        .filter((fingerprint): fingerprint is string => fingerprint !== null)
    );
  }

  /**
   * One bounded, tenant-scoped candidate window for near-duplicate review
   * evidence: every posted transaction on this account within a narrow
   * calendar window, regardless of type/amount — the caller groups and
   * filters in memory by (type, amountMinor, day) per staged row so a whole
   * import batch costs one query, not one per row. Bounded by `limit` per
   * the algorithm's declared resource contract.
   */
  async findNearDuplicateCandidateWindow(
    userId: string,
    accountId: string,
    windowStart: Date,
    windowEndExclusive: Date,
    limit: number
  ): Promise<
    Array<{
      transactionId: string;
      type: TransactionType;
      amountMinor: number;
      description: string;
      source: TransactionSource;
      occurredAt: Date;
    }>
  > {
    const rows = await this.db
      .select({
        transactionId: transactions.id,
        type: transactions.type,
        amountMinor: transactions.amountMinor,
        description: transactions.description,
        source: transactions.source,
        occurredAt: transactions.occurredAt
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.accountId, accountId),
          eq(transactions.status, "posted"),
          gte(transactions.occurredAt, windowStart),
          lt(transactions.occurredAt, windowEndExclusive)
        )
      )
      .orderBy(transactions.occurredAt, transactions.id)
      .limit(limit);
    return rows;
  }

  async summarizeBillableCycle(
    userId: string,
    accountId: string,
    cycleStart: Date,
    cycleEndExclusive: Date,
    tx: DbTx
  ): Promise<number> {
    const [row] = await tx
      .select({
        total: sql<number>`COALESCE(SUM(
          CASE
            WHEN ${transactions.type} = 'expense' THEN ${transactions.amountMinor}
            ELSE -${transactions.amountMinor}
          END
        ), 0)`.mapWith(Number)
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.accountId, accountId),
          eq(transactions.status, "posted"),
          isNull(transactions.billId),
          gte(transactions.occurredAt, cycleStart),
          lt(transactions.occurredAt, cycleEndExclusive)
        )
      );
    return Math.max(0, row?.total ?? 0);
  }

  async findReconciliationCandidates(
    userId: string,
    accountId: string,
    cycleStart: Date,
    cycleEndExclusive: Date
  ): Promise<Transaction[]> {
    const rows = await this.db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.accountId, accountId),
          gte(transactions.occurredAt, cycleStart),
          lt(transactions.occurredAt, cycleEndExclusive)
        )
      )
      .orderBy(transactions.occurredAt, transactions.id);
    return rows.map(toTransaction);
  }

  /**
   * Signed ledger movement strictly before a boundary. Every append-only row
   * participates, including reversals; filtering by current status would
   * remove the original side of a compensated entry and corrupt history.
   */
  async sumAccountDeltaBefore(userId: string, accountId: string, before: Date): Promise<number> {
    const [row] = await this.db
      .select({
        total:
          sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amountMinor} ELSE -${transactions.amountMinor} END), 0)`.mapWith(
            Number
          )
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.accountId, accountId),
          lt(transactions.occurredAt, before)
        )
      );
    return row?.total ?? 0;
  }

  /**
   * Bounded candidate blocking for statement assignment. The caller derives
   * the small type/amount/date sets from parsed statement rows; no narration
   * is part of this database predicate.
   */
  async findBoundedReconciliationCandidates(
    userId: string,
    query: ReconciliationCandidateQuery
  ): Promise<ReconciliationCandidateResult> {
    if (
      query.types.length === 0 ||
      query.amountMinors.length === 0 ||
      !Number.isSafeInteger(query.limit) ||
      query.limit < 1
    ) {
      return { items: [], limitHit: false };
    }
    const rows = await this.db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.accountId, query.accountId),
          eq(transactions.status, "posted"),
          isNull(transactions.billId),
          inArray(transactions.type, [...query.types]),
          inArray(transactions.amountMinor, [...query.amountMinors]),
          gte(transactions.occurredAt, query.from),
          lt(transactions.occurredAt, query.toExclusive)
        )
      )
      .orderBy(transactions.occurredAt, transactions.id)
      .limit(query.limit + 1);
    return {
      items: rows.slice(0, query.limit).map(toTransaction),
      limitHit: rows.length > query.limit
    };
  }

  async sumPostedBillPayments(
    userId: string,
    billId: CreditCardBillId,
    tx?: DbTx
  ): Promise<number> {
    const executor = tx ?? this.db;
    const [row] = await executor
      .select({
        total: sql<number>`COALESCE(SUM(${transactions.amountMinor}), 0)`.mapWith(Number)
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.billId, billId),
          eq(transactions.type, "income"),
          eq(transactions.status, "posted")
        )
      );
    return row?.total ?? 0;
  }

  async findByIdempotencyKey(userId: string, idempotencyKey: string): Promise<Transaction | null> {
    const [row] = await this.db
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.idempotencyKey, idempotencyKey)));
    return row === undefined ? null : toTransaction(row);
  }

  async findPostedById(
    userId: string,
    transactionId: string,
    tx: DbTx
  ): Promise<Transaction | null> {
    const [row] = await tx
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.userId, userId),
          eq(transactions.status, "posted")
        )
      );
    return row === undefined ? null : toTransaction(row);
  }

  async findPostedByIdForUpdate(
    userId: string,
    transactionId: string,
    tx: DbTx
  ): Promise<Transaction | null> {
    const [row] = await tx
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.userId, userId),
          eq(transactions.status, "posted")
        )
      )
      .for("update");
    return row === undefined ? null : toTransaction(row);
  }

  async findById(userId: string, transactionId: string, tx?: DbTx): Promise<Transaction | null> {
    const executor = tx ?? this.db;
    const [row] = await executor
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, transactionId), eq(transactions.userId, userId)));
    return row === undefined ? null : toTransaction(row);
  }

  async findByIds(
    userId: string,
    transactionIds: readonly string[],
    tx?: DbTx
  ): Promise<Transaction[]> {
    if (transactionIds.length === 0) return [];
    const executor = tx ?? this.db;
    const rows = await executor
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userId), inArray(transactions.id, [...transactionIds])));
    return rows.map(toTransaction);
  }

  async assignCategory(
    userId: string,
    transactionIds: readonly string[],
    categoryId: string,
    tx: DbTx
  ): Promise<number> {
    if (transactionIds.length === 0) return 0;
    const rows = await tx
      .update(transactions)
      .set({ categoryId, updatedAt: new Date() })
      .where(and(eq(transactions.userId, userId), inArray(transactions.id, [...transactionIds])))
      .returning({ id: transactions.id });
    return rows.length;
  }

  async updateNonMonetaryFields(
    userId: string,
    transactionId: string,
    patch: UpdateTransaction,
    tx: DbTx
  ): Promise<Transaction | null> {
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.description !== undefined) set.description = patch.description;
    if (patch.tags !== undefined) set.tags = patch.tags;
    if (patch.categoryId !== undefined) set.categoryId = patch.categoryId;

    const [row] = await tx
      .update(transactions)
      .set(set)
      .where(and(eq(transactions.id, transactionId), eq(transactions.userId, userId)))
      .returning();
    return row === undefined ? null : toTransaction(row);
  }

  async attachToRecurringRule(
    userId: string,
    transactionId: string,
    recurringRuleId: string,
    tx: DbTx
  ): Promise<Transaction | null> {
    const [row] = await tx
      .update(transactions)
      .set({ recurringRuleId, updatedAt: new Date() })
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.userId, userId),
          eq(transactions.status, "posted"),
          isNull(transactions.recurringRuleId)
        )
      )
      .returning();
    return row === undefined ? null : toTransaction(row);
  }

  async attachToTransferGroup(
    userId: string,
    transactionId: string,
    transferGroupId: string,
    tx: DbTx
  ): Promise<Transaction | null> {
    const [row] = await tx
      .update(transactions)
      .set({ transferGroupId, updatedAt: new Date() })
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.userId, userId),
          eq(transactions.status, "posted"),
          isNull(transactions.transferGroupId)
        )
      )
      .returning();
    return row === undefined ? null : toTransaction(row);
  }

  async findByReversalOf(userId: string, transactionId: string): Promise<Transaction | null> {
    const [row] = await this.db
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.reversalOf, transactionId)));
    return row === undefined ? null : toTransaction(row);
  }

  async createReversal(
    userId: string,
    original: Transaction,
    tx: DbTx,
    transferGroupId?: string
  ): Promise<Transaction> {
    const now = new Date();
    const [row] = await tx
      .insert(transactions)
      .values({
        userId,
        accountId: original.accountId,
        categoryId: original.categoryId ?? null,
        type: original.type === "expense" ? "income" : "expense",
        amountMinor: original.amountMinor,
        currency: "INR",
        occurredAt: now,
        description: `Reversal: ${original.description}`,
        tags: original.tags,
        source: "manual",
        status: "reversal",
        reversalOf: original.id,
        transferGroupId: transferGroupId ?? null,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    if (row === undefined) throw new Error("Reversal insert did not return a row.");
    return toTransaction(row);
  }

  /**
   * Persists `dedupeFingerprintV2` (type-aware) only — new rows deliberately
   * leave the legacy `dedupeHash` column null rather than repopulating it, so
   * the type-blind v1 unique index can never collide across two genuinely
   * different, differently-typed transactions going forward. Old rows keep
   * whatever v1 hash they already have; see `findExistingDedupeHashes`.
   */
  async insertImportedRows(
    userId: string,
    accountId: string,
    importBatchId: ImportBatchId,
    rows: readonly (ParsedRow & { dedupeFingerprintV2: string; categoryId?: string })[],
    tx: DbTx
  ): Promise<void> {
    if (rows.length === 0) return;
    const now = new Date();
    await tx.insert(transactions).values(
      rows.map((row) => ({
        userId,
        accountId,
        categoryId: row.categoryId ?? null,
        type: row.type,
        amountMinor: row.amountMinor,
        currency: "INR" as const,
        occurredAt: row.occurredAt,
        description: row.description,
        tags: [],
        source: "csv_import" as const,
        status: "posted" as const,
        importBatchId,
        dedupeFingerprintV2: row.dedupeFingerprintV2,
        createdAt: now,
        updatedAt: now
      }))
    );
  }

  async findPostedByImportBatchId(
    userId: string,
    importBatchId: ImportBatchId
  ): Promise<Transaction[]> {
    const rows = await this.db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.importBatchId, importBatchId),
          eq(transactions.status, "posted")
        )
      );
    return rows.map(toTransaction);
  }

  /**
   * Bulk compensating-entry reversal for import revert: one reversal doc
   * per original + one bulk update flipping every original to "reversed",
   * both within the caller's chunk transaction. Mirrors createReversal +
   * markReversed's per-row logic, batched.
   */
  async insertBulkReversals(
    userId: string,
    originals: readonly Transaction[],
    tx: DbTx
  ): Promise<Transaction[]> {
    if (originals.length === 0) return [];
    const now = new Date();
    const inserted = await tx
      .insert(transactions)
      .values(
        originals.map((original) => ({
          userId,
          accountId: original.accountId,
          categoryId: original.categoryId ?? null,
          type: original.type === "expense" ? ("income" as const) : ("expense" as const),
          amountMinor: original.amountMinor,
          currency: "INR" as const,
          occurredAt: now,
          description: `Reversal: ${original.description}`,
          tags: original.tags,
          source: "manual" as const,
          status: "reversal" as const,
          reversalOf: original.id,
          createdAt: now,
          updatedAt: now
        }))
      )
      .returning();

    for (const [index, original] of originals.entries()) {
      const reversal = inserted[index];
      if (reversal === undefined)
        throw new Error("Reversal insert did not return a row for every original.");
      await tx
        .update(transactions)
        .set({ status: "reversed", reversedBy: reversal.id, updatedAt: now })
        .where(
          and(
            eq(transactions.id, original.id),
            eq(transactions.userId, userId),
            eq(transactions.status, "posted")
          )
        );
    }

    return inserted.map(toTransaction);
  }

  async findPostedLegsByTransferGroupId(
    userId: string,
    transferGroupId: string,
    tx: DbTx
  ): Promise<Transaction[]> {
    const rows = await tx
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.transferGroupId, transferGroupId),
          eq(transactions.status, "posted")
        )
      );
    return rows.map(toTransaction);
  }

  async findLegsByTransferGroupId(
    userId: string,
    transferGroupId: string,
    tx?: DbTx
  ): Promise<Transaction[]> {
    const executor = tx ?? this.db;
    const rows = await executor
      .select()
      .from(transactions)
      .where(
        and(eq(transactions.userId, userId), eq(transactions.transferGroupId, transferGroupId))
      );
    return rows.map(toTransaction);
  }

  async findPostedTransferLegsInRange(
    userId: string,
    from: Date,
    toExclusive: Date
  ): Promise<Transaction[]> {
    const rows = await this.db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          isNotNull(transactions.transferGroupId),
          eq(transactions.status, "posted"),
          gte(transactions.occurredAt, from),
          lt(transactions.occurredAt, toExclusive)
        )
      )
      .orderBy(desc(transactions.occurredAt), desc(transactions.id));
    return rows.map(toTransaction);
  }

  async countLifetimeTransfers(userId: string): Promise<number> {
    const [row] = await this.db
      .select({
        count: sql<string>`count(distinct ${transactions.transferGroupId})::bigint`
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          isNotNull(transactions.transferGroupId),
          eq(transactions.status, "posted")
        )
      );
    return parseSafeIntegerMinor(row?.count ?? 0);
  }

  async markReversed(
    userId: string,
    transactionId: string,
    reversalId: string,
    tx: DbTx
  ): Promise<boolean> {
    const rows = await tx
      .update(transactions)
      .set({ status: "reversed", reversedBy: reversalId, updatedAt: new Date() })
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.userId, userId),
          eq(transactions.status, "posted")
        )
      )
      .returning({ id: transactions.id });
    return rows.length === 1;
  }
}

type TransactionRow = typeof transactions.$inferSelect;

function toTransaction(row: TransactionRow): Transaction {
  const normalized = normalizeTransactionText(row.description);
  return TransactionSchema.parse({
    ...stripNulls(row),
    paymentRail: normalized.paymentRail,
    counterpartyHandle: normalized.counterpartyHandle
  });
}

function encodeCursor(transaction: Transaction): string {
  return encodeCursorPayload({
    occurredAt: transaction.occurredAt.toISOString(),
    amountMinor: transaction.amountMinor,
    id: transaction.id
  });
}

function decodeCursor(cursor: string): { occurredAt: Date; amountMinor?: number; id: string } {
  const payload = decodeCursorPayload(cursor, CursorPayloadSchema);
  return {
    occurredAt: new Date(payload.occurredAt),
    ...(payload.amountMinor !== undefined ? { amountMinor: payload.amountMinor } : {}),
    id: payload.id
  };
}

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}
