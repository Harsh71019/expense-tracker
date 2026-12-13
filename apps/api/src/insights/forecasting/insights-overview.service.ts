import { Inject, Injectable } from "@nestjs/common";
import {
  InsightsOverviewSchema,
  MonthSchema,
  type InsightsMerchantCreepItem,
  type InsightsOverview,
  type InsightsOverviewCallout,
  type Month
} from "@treasury-ops/shared";
import { and, eq, gte, lte, sql } from "drizzle-orm";

import { DATABASE_CONNECTION, type DrizzleDb } from "../../common/db/db.module.js";
import { isActiveAssetFunding } from "../../common/db/asset-funding-active.js";
import { assetFundings, recurringRules, transactions } from "../../common/db/schema/index.js";
import { istMonthBounds, toISTCalendarDate, toISTMonth } from "../../common/time/ist.js";

const ONE_DAY_MS = 86_400_000;

function shiftMonth(month: string, delta: number): Month {
  const [yStr, mStr] = month.split("-");
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
  return MonthSchema.parse(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
}

function isWeekendIST(dateStr: string): boolean {
  const day = new Date(`${dateStr}T00:00:00+05:30`).getUTCDay();
  // Shift +5:30 is still Saturday/Sunday in UTC day for that timestamp (midnight IST = 18:30 UTC prev day; parse noon IST instead!)
  const noon = new Date(`${dateStr}T12:00:00+05:30`).getUTCDay();
  return day < 0 || noon === 0 || noon === 6;
}

function rruleToMonthlyMultiplier(rrule: string): number {
  const upper = rrule.toUpperCase();
  const intervalMatch = /INTERVAL=(\d+)/.exec(upper);
  const interval = intervalMatch !== null ? Math.max(1, Number(intervalMatch[1])) : 1;
  if (upper.includes("FREQ=DAILY")) return 30 / interval;
  if (upper.includes("FREQ=WEEKLY")) return 4.33 / interval;
  if (upper.includes("FREQ=YEARLY")) return 1 / (12 * interval);
  return 1 / interval;
}

@Injectable()
export class InsightsOverviewService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb) {}

  async getOverview(userId: string, asOf: Date = new Date()): Promise<InsightsOverview> {
    const month = toISTMonth(asOf);
    const prevMonth = shiftMonth(month, -1);
    const prevBounds = istMonthBounds(prevMonth);
    const currBounds = istMonthBounds(month);
    const window60dStart = new Date(asOf.getTime() - 60 * ONE_DAY_MS);
    const queryStart = prevBounds.start < window60dStart ? prevBounds.start : window60dStart;

    const [expenseRows, recurringRows] = await Promise.all([
      this.db
        .select({
          amountMinor: transactions.amountMinor,
          description: transactions.description,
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
            eq(transactions.type, "expense"),
            eq(transactions.purpose, "ordinary"),
            sql`${transactions.transferGroupId} IS NULL`,
            sql`${assetFundings.id} IS NULL`,
            gte(transactions.occurredAt, queryStart),
            lte(transactions.occurredAt, asOf)
          )
        ),
      this.db
        .select({
          templateType: recurringRules.templateType,
          templateAmountMinor: recurringRules.templateAmountMinor,
          rrule: recurringRules.rrule,
          isPaused: recurringRules.isPaused
        })
        .from(recurringRules)
        .where(and(eq(recurringRules.userId, userId), eq(recurringRules.isPaused, false)))
    ]);

    let currentSpendMinor = 0;
    let prevSpendMinor = 0;
    let weekdayTotal = 0;
    let weekendTotal = 0;
    const weekdayDates = new Set<string>();
    const weekendDates = new Set<string>();

    const cutoff30d = new Date(asOf.getTime() - 30 * ONE_DAY_MS);
    const merchantStats = new Map<
      string,
      { label: string; currentMinor: number; prevMinor: number; txnCount: number }
    >();

    for (const row of expenseRows) {
      if (row.occurredAt >= currBounds.start) {
        currentSpendMinor += row.amountMinor;
        const istDay = toISTCalendarDate(row.occurredAt);
        if (isWeekendIST(istDay)) {
          weekendTotal += row.amountMinor;
          weekendDates.add(istDay);
        } else {
          weekdayTotal += row.amountMinor;
          weekdayDates.add(istDay);
        }
      } else if (row.occurredAt >= prevBounds.start && row.occurredAt < currBounds.start) {
        prevSpendMinor += row.amountMinor;
      }

      const rawDesc = row.description.trim();
      const key = rawDesc.toLowerCase();
      if (key.length > 0 && row.occurredAt >= window60dStart) {
        const entry = merchantStats.get(key) ?? {
          label: rawDesc,
          currentMinor: 0,
          prevMinor: 0,
          txnCount: 0
        };
        if (row.occurredAt >= cutoff30d) {
          entry.currentMinor += row.amountMinor;
          entry.txnCount += 1;
        } else {
          entry.prevMinor += row.amountMinor;
        }
        merchantStats.set(key, entry);
      }
    }

    const weekdayDailyAvgMinor =
      weekdayDates.size > 0 ? Math.round(weekdayTotal / weekdayDates.size) : 0;
    const weekendDailyAvgMinor =
      weekendDates.size > 0 ? Math.round(weekendTotal / weekendDates.size) : 0;

    let activeRecurringMonthlyMinor = 0;
    let activeSubscriptionCount = 0;
    for (const rule of recurringRows) {
      if (rule.templateType === "expense") {
        activeSubscriptionCount += 1;
        activeRecurringMonthlyMinor += Math.round(
          rule.templateAmountMinor * rruleToMonthlyMultiplier(rule.rrule)
        );
      }
    }

    const momDeltaMinor = currentSpendMinor - prevSpendMinor;
    const momDeltaPct =
      prevSpendMinor > 0 ? Math.round((momDeltaMinor / prevSpendMinor) * 1000) / 10 : null;

    const topMerchants: InsightsMerchantCreepItem[] = [...merchantStats.values()]
      .filter((m) => m.currentMinor > 0 || m.prevMinor > 0)
      .sort((a, b) => b.currentMinor - a.currentMinor)
      .slice(0, 6)
      .map((m) => ({
        description: m.label,
        currentMinor: m.currentMinor,
        prevMinor: m.prevMinor,
        deltaMinor: m.currentMinor - m.prevMinor,
        txnCount: m.txnCount
      }));

    const callouts: InsightsOverviewCallout[] = [];
    if (momDeltaPct !== null) {
      callouts.push({
        id: "mom-burn",
        tone: momDeltaMinor > 0 ? "warning" : "positive",
        title:
          momDeltaMinor > 0
            ? `Month-to-date spend is ${momDeltaPct.toFixed(1)}% above ${prevMonth}`
            : `Month-to-date spend is ${Math.abs(momDeltaPct).toFixed(1)}% below ${prevMonth}`,
        detail: "Compares posted non-transfer ordinary expenses in the current IST month.",
        href: "/reports"
      });
    }
    if (weekendDailyAvgMinor > 0 || weekdayDailyAvgMinor > 0) {
      const weekendHigher = weekendDailyAvgMinor > weekdayDailyAvgMinor;
      callouts.push({
        id: "weekend-split",
        tone: weekendHigher ? "neutral" : "positive",
        title: weekendHigher
          ? "Weekend daily burn outpaces weekdays"
          : "Weekday spending leads your daily burn",
        detail: "Helps identify discretionary weekend clusters vs routine weekday outgo.",
        href: "/spending-warnings"
      });
    }
    const fastestCreep = topMerchants
      .filter((m) => m.deltaMinor > 0)
      .sort((a, b) => b.deltaMinor - a.deltaMinor)[0];
    if (fastestCreep !== undefined) {
      callouts.push({
        id: "merchant-creep",
        tone: "warning",
        title: `${fastestCreep.description} leads 30-day merchant growth`,
        detail: `${fastestCreep.txnCount} transaction(s) in the trailing 30-day window.`,
        href: "/transactions"
      });
    }

    return InsightsOverviewSchema.parse({
      asOf,
      month,
      prevMonth,
      summary: {
        currentSpendMinor,
        prevSpendMinor,
        momDeltaMinor,
        momDeltaPct,
        weekdayDailyAvgMinor,
        weekendDailyAvgMinor,
        activeRecurringMonthlyMinor,
        activeSubscriptionCount
      },
      weekdayVsWeekend: [
        {
          label: "Weekday daily avg",
          avgDailyMinor: weekdayDailyAvgMinor,
          totalMinor: weekdayTotal
        },
        {
          label: "Weekend daily avg",
          avgDailyMinor: weekendDailyAvgMinor,
          totalMinor: weekendTotal
        }
      ],
      topMerchants,
      callouts
    });
  }
}
