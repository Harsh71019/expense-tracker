import { Inject, Injectable } from "@nestjs/common";
import {
  AccountsOverviewSchema,
  parseSafeIntegerMinor,
  sumMinorAmounts,
  type Account,
  type AccountBalancePoint,
  type AccountOverviewUnpaidBill,
  type AccountType,
  type AccountsOverview,
  type AccountsOverviewRange
} from "@treasury-ops/shared";
import { and, desc, eq, gte, inArray, isNotNull, lt, sql } from "drizzle-orm";

import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import { creditCardBills, transactions } from "../common/db/schema/index.js";
import { buildAccountInsightsWindow } from "./account-insights-window.js";

const IST_TIME_ZONE = "Asia/Kolkata";
const MAX_SPARKLINE_POINTS = 30;
const ACCOUNT_TYPE_ORDER: readonly AccountType[] = [
  "bank",
  "cash",
  "wallet",
  "investment",
  "credit_card"
];

function parseCount(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new RangeError("Count exceeds the supported integer range.");
  }
  return parsed;
}

function roundPct(numerator: number, denominator: number): number {
  if (denominator <= 0 || numerator <= 0) return 0;
  const pct = (numerator / denominator) * 100;
  return Math.min(100, Math.round(pct * 10) / 10);
}

function downsampleSparkline(points: readonly AccountBalancePoint[]): AccountBalancePoint[] {
  if (points.length <= MAX_SPARKLINE_POINTS) return [...points];
  const sampled: AccountBalancePoint[] = [];
  const lastIndex = points.length - 1;
  for (let i = 0; i < MAX_SPARKLINE_POINTS; i += 1) {
    const idx = Math.round((i * lastIndex) / (MAX_SPARKLINE_POINTS - 1));
    const point = points[idx];
    if (point !== undefined) sampled.push(point);
  }
  return sampled;
}

@Injectable()
export class AccountOverviewRepository {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb) {}

  async getOverview(
    userId: string,
    allAccounts: readonly Account[],
    range: AccountsOverviewRange,
    includeArchived: boolean,
    now = new Date()
  ): Promise<AccountsOverview> {
    const window = buildAccountInsightsWindow(range, now, now);
    const activeAccounts = allAccounts.filter((account) => !account.isArchived);
    const archivedCount = allAccounts.length - activeAccounts.length;
    const visibleAccounts = includeArchived ? allAccounts : activeAccounts;

    const periodExpr =
      window.bucket === "day"
        ? sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM-DD')`
        : sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${IST_TIME_ZONE}, 'YYYY-MM-01')`;

    const inWindow = and(
      eq(transactions.userId, userId),
      gte(transactions.occurredAt, window.from),
      lt(transactions.occurredAt, window.toExclusive)
    );

    const [priorRows, summaryRows, movementRows, lastActivityRows, billRows] = await Promise.all([
      this.db
        .select({
          accountId: transactions.accountId,
          deltaMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amountMinor} else -${transactions.amountMinor} end), 0)::bigint`
        })
        .from(transactions)
        .where(and(eq(transactions.userId, userId), lt(transactions.occurredAt, window.from)))
        .groupBy(transactions.accountId),
      this.db
        .select({
          accountId: transactions.accountId,
          incomeMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amountMinor} else 0 end), 0)::bigint`,
          expenseMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amountMinor} else 0 end), 0)::bigint`,
          transactionCount: sql<string>`count(*)::bigint`
        })
        .from(transactions)
        .where(inWindow)
        .groupBy(transactions.accountId),
      this.db
        .select({
          accountId: transactions.accountId,
          period: periodExpr,
          incomeMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amountMinor} else 0 end), 0)::bigint`,
          expenseMinor: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amountMinor} else 0 end), 0)::bigint`
        })
        .from(transactions)
        .where(inWindow)
        .groupBy(transactions.accountId, sql`2`)
        .orderBy(sql`2`),
      this.db
        .select({
          accountId: transactions.accountId,
          lastActivityAt: sql<Date | string | null>`max(${transactions.occurredAt})`
        })
        .from(transactions)
        .where(eq(transactions.userId, userId))
        .groupBy(transactions.accountId),
      this.db
        .select({
          id: creditCardBills.id,
          accountId: creditCardBills.accountId,
          amountDueMinor: creditCardBills.amountDueMinor,
          dueDate: creditCardBills.dueDate
        })
        .from(creditCardBills)
        .where(eq(creditCardBills.userId, userId))
        .orderBy(desc(creditCardBills.dueDate), desc(creditCardBills.id))
    ]);

    const billIds = billRows.map((row) => row.id);
    const paidRows =
      billIds.length === 0
        ? []
        : await this.db
            .select({
              billId: transactions.billId,
              paidMinor: sql<string>`coalesce(sum(${transactions.amountMinor}), 0)::bigint`
            })
            .from(transactions)
            .where(
              and(
                eq(transactions.userId, userId),
                inArray(transactions.billId, billIds),
                isNotNull(transactions.billId),
                eq(transactions.type, "income"),
                eq(transactions.status, "posted")
              )
            )
            .groupBy(transactions.billId);

    const paidByBillId = new Map<string, number>();
    for (const row of paidRows) {
      if (row.billId !== null) {
        paidByBillId.set(row.billId, parseSafeIntegerMinor(row.paidMinor));
      }
    }

    const unpaidBillByAccount = new Map<string, AccountOverviewUnpaidBill>();
    const activeAccountIds = new Set(activeAccounts.map((account) => account.id));
    let unpaidCardBillsMinor = 0;
    let unpaidCardBillsCount = 0;

    for (const bill of billRows) {
      const paidMinor = paidByBillId.get(bill.id) ?? 0;
      const remainingMinor = Math.max(0, bill.amountDueMinor - paidMinor);
      if (remainingMinor <= 0) continue;

      if (activeAccountIds.has(bill.accountId)) {
        unpaidCardBillsMinor = sumMinorAmounts([unpaidCardBillsMinor, remainingMinor]);
        unpaidCardBillsCount += 1;
      }

      if (!unpaidBillByAccount.has(bill.accountId)) {
        unpaidBillByAccount.set(bill.accountId, {
          billId: bill.id,
          amountDueMinor: bill.amountDueMinor,
          remainingMinor,
          dueDate: bill.dueDate
        });
      }
    }

    const priorByAccount = new Map<string, number>();
    for (const row of priorRows) {
      priorByAccount.set(row.accountId, parseSafeIntegerMinor(row.deltaMinor));
    }

    const summaryByAccount = new Map<
      string,
      { incomeMinor: number; expenseMinor: number; transactionCount: number }
    >();
    for (const row of summaryRows) {
      summaryByAccount.set(row.accountId, {
        incomeMinor: parseSafeIntegerMinor(row.incomeMinor),
        expenseMinor: parseSafeIntegerMinor(row.expenseMinor),
        transactionCount: parseCount(row.transactionCount)
      });
    }

    const movementsByAccount = new Map<
      string,
      Map<string, { incomeMinor: number; expenseMinor: number }>
    >();
    for (const row of movementRows) {
      let accountMap = movementsByAccount.get(row.accountId);
      if (accountMap === undefined) {
        accountMap = new Map();
        movementsByAccount.set(row.accountId, accountMap);
      }
      accountMap.set(row.period, {
        incomeMinor: parseSafeIntegerMinor(row.incomeMinor),
        expenseMinor: parseSafeIntegerMinor(row.expenseMinor)
      });
    }

    const lastActivityByAccount = new Map<string, Date>();
    for (const row of lastActivityRows) {
      if (row.lastActivityAt !== null) {
        const parsed =
          row.lastActivityAt instanceof Date ? row.lastActivityAt : new Date(row.lastActivityAt);
        if (!Number.isNaN(parsed.getTime())) {
          lastActivityByAccount.set(row.accountId, parsed);
        }
      }
    }

    // Active summary totals
    let netPositionMinor = 0;
    let totalAssetsMinor = 0;
    let totalLiabilitiesMinor = 0;
    let liquidCashMinor = 0;
    let investmentBalanceMinor = 0;
    let creditCardDebtMinor = 0;
    let periodInflowMinor = 0;
    let periodOutflowMinor = 0;

    for (const account of activeAccounts) {
      netPositionMinor = sumMinorAmounts([netPositionMinor, account.balanceMinor]);
      if (account.balanceMinor >= 0) {
        totalAssetsMinor = sumMinorAmounts([totalAssetsMinor, account.balanceMinor]);
      } else {
        totalLiabilitiesMinor = sumMinorAmounts([
          totalLiabilitiesMinor,
          Math.abs(account.balanceMinor)
        ]);
      }
      if (
        (account.type === "bank" || account.type === "cash" || account.type === "wallet") &&
        account.balanceMinor > 0
      ) {
        liquidCashMinor = sumMinorAmounts([liquidCashMinor, account.balanceMinor]);
      }
      if (account.type === "investment") {
        investmentBalanceMinor = sumMinorAmounts([investmentBalanceMinor, account.balanceMinor]);
      }
      if (account.type === "credit_card" && account.balanceMinor < 0) {
        creditCardDebtMinor = sumMinorAmounts([
          creditCardDebtMinor,
          Math.abs(account.balanceMinor)
        ]);
      }

      const acctSummary = summaryByAccount.get(account.id);
      if (acctSummary !== undefined) {
        periodInflowMinor = sumMinorAmounts([periodInflowMinor, acctSummary.incomeMinor]);
        periodOutflowMinor = sumMinorAmounts([periodOutflowMinor, acctSummary.expenseMinor]);
      }
    }

    const totalAbsBalance = sumMinorAmounts([totalAssetsMinor, totalLiabilitiesMinor]);
    const byType = ACCOUNT_TYPE_ORDER.map((type) => {
      const group = activeAccounts.filter((account) => account.type === type);
      if (group.length === 0) return null;
      const balanceMinor = sumMinorAmounts(group.map((account) => account.balanceMinor));
      const inflowMinor = sumMinorAmounts(
        group.map((account) => summaryByAccount.get(account.id)?.incomeMinor ?? 0)
      );
      const outflowMinor = sumMinorAmounts(
        group.map((account) => summaryByAccount.get(account.id)?.expenseMinor ?? 0)
      );
      return {
        type,
        count: group.length,
        balanceMinor,
        inflowMinor,
        outflowMinor,
        sharePct: roundPct(Math.abs(balanceMinor), totalAbsBalance)
      };
    }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    const items = visibleAccounts.map((account) => {
      const priorDelta = priorByAccount.get(account.id) ?? 0;
      let runningBalance = sumMinorAmounts([account.openingBalanceMinor, priorDelta]);
      const accountMovements = movementsByAccount.get(account.id);
      const rawSparkline: AccountBalancePoint[] = window.periods.map((periodKey) => {
        const mv = accountMovements?.get(periodKey);
        if (mv !== undefined) {
          runningBalance = sumMinorAmounts([runningBalance, mv.incomeMinor, -mv.expenseMinor]);
        }
        return { period: periodKey, balanceMinor: runningBalance };
      });

      const acctSummary = summaryByAccount.get(account.id);
      const inflow = acctSummary?.incomeMinor ?? 0;
      const outflow = acctSummary?.expenseMinor ?? 0;
      const sharePct = account.isArchived
        ? 0
        : account.balanceMinor >= 0
          ? roundPct(account.balanceMinor, totalAssetsMinor)
          : roundPct(Math.abs(account.balanceMinor), totalLiabilitiesMinor);

      return {
        ...account,
        periodInflowMinor: inflow,
        periodOutflowMinor: outflow,
        periodNetMinor: sumMinorAmounts([inflow, -outflow]),
        transactionCount: acctSummary?.transactionCount ?? 0,
        lastActivityAt: lastActivityByAccount.get(account.id) ?? null,
        sharePct,
        sparkline: downsampleSparkline(rawSparkline),
        unpaidBill: unpaidBillByAccount.get(account.id) ?? null
      };
    });

    return AccountsOverviewSchema.parse({
      range,
      from: window.from,
      to: window.to,
      summary: {
        netPositionMinor,
        totalAssetsMinor,
        totalLiabilitiesMinor,
        liquidCashMinor,
        investmentBalanceMinor,
        creditCardDebtMinor,
        unpaidCardBillsMinor,
        unpaidCardBillsCount,
        periodInflowMinor,
        periodOutflowMinor,
        periodNetMinor: sumMinorAmounts([periodInflowMinor, -periodOutflowMinor]),
        activeCount: activeAccounts.length,
        archivedCount
      },
      byType,
      accounts: items
    });
  }
}
