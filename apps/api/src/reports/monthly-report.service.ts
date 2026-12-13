import { Injectable } from "@nestjs/common";
import {
  MonthSchema,
  ReportsOverviewSchema,
  buildCategoryRollupNodes,
  type Month,
  type MonthlyReport,
  type ReportCategoryVarianceItem,
  type ReportTrendPoint,
  type ReportsOverview
} from "@treasury-ops/shared";

import { CategoryRepository } from "../categories/category.repository.js";
import { istMonthBounds, toISTMonth } from "../common/time/ist.js";
import { MonthlyRollupService } from "./monthly-rollup.service.js";

const MONTH_LABEL_FMT = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "2-digit",
  timeZone: "Asia/Kolkata"
});

function shiftMonthStr(month: Month, delta: number): Month {
  const [yStr, mStr] = month.split("-");
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
  return MonthSchema.parse(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
}

/**
 * Stored rollups keep per-category direct amounts; the hierarchy is applied
 * here on every read. Keeping it out of the cache means their meaning, and so
 * MONTHLY_ROLLUP_FORMULA_VERSION, is unchanged, and moving a category takes
 * effect without invalidating any month. Archived categories are included so
 * that their historical spend stays in its parent's total.
 */
@Injectable()
export class MonthlyReportService {
  constructor(
    private readonly rollups: MonthlyRollupService,
    private readonly categories: CategoryRepository
  ) {}

  async getReport(userId: string, month: Month): Promise<MonthlyReport | null> {
    const rollup = await this.rollups.getOrCompute(userId, month);
    if (rollup === null) return null;
    const categories = await this.categories.list(userId, true);
    return {
      ...rollup,
      consumptionTree: buildCategoryRollupNodes(categories, rollup.consumptionByCategory)
    };
  }

  async getOverview(userId: string, requestedMonth?: Month): Promise<ReportsOverview> {
    const month = requestedMonth ?? MonthSchema.parse(toISTMonth(new Date()));
    const prevMonth = shiftMonthStr(month, -1);
    const trendMonths: Month[] = [
      shiftMonthStr(month, -3),
      shiftMonthStr(month, -2),
      prevMonth,
      month
    ];

    const [categories, ...rawRollups] = await Promise.all([
      this.categories.list(userId, true),
      ...trendMonths.map((m) => this.rollups.getOrCompute(userId, m).catch(() => null))
    ]);

    const reportsByMonth = new Map<Month, MonthlyReport | null>();
    for (let i = 0; i < trendMonths.length; i += 1) {
      const m = trendMonths[i];
      const r = rawRollups[i];
      if (m === undefined) continue;
      reportsByMonth.set(
        m,
        r == null
          ? null
          : {
              ...r,
              consumptionTree: buildCategoryRollupNodes(categories, r.consumptionByCategory)
            }
      );
    }

    const report = reportsByMonth.get(month) ?? null;
    const prevReport = reportsByMonth.get(prevMonth) ?? null;

    const currentIncome = report?.totalIncomeMinor ?? 0;
    const prevIncome = prevReport?.totalIncomeMinor ?? 0;
    const currentConsumption = report?.totalConsumptionMinor ?? 0;
    const prevConsumption = prevReport?.totalConsumptionMinor ?? 0;
    const currentFunding = report?.totalAssetFundingMinor ?? 0;
    const prevFunding = prevReport?.totalAssetFundingMinor ?? 0;
    const currentSavings = currentIncome - currentConsumption;
    const prevSavings = prevIncome - prevConsumption;

    const precedingReports = trendMonths
      .slice(0, 3)
      .map((m) => reportsByMonth.get(m) ?? null)
      .filter((r): r is MonthlyReport => r !== null);
    const rollingAvgConsumptionMinor =
      precedingReports.length > 0
        ? Math.round(
            precedingReports.reduce((s, r) => s + r.totalConsumptionMinor, 0) /
              precedingReports.length
          )
        : 0;
    const rollingAvgIncomeMinor =
      precedingReports.length > 0
        ? Math.round(
            precedingReports.reduce((s, r) => s + r.totalIncomeMinor, 0) / precedingReports.length
          )
        : 0;

    const trend: ReportTrendPoint[] = trendMonths.map((m) => {
      const r = reportsByMonth.get(m) ?? null;
      return {
        month: m,
        label: MONTH_LABEL_FMT.format(istMonthBounds(m).start),
        incomeMinor: r?.totalIncomeMinor ?? 0,
        consumptionMinor: r?.totalConsumptionMinor ?? 0,
        assetFundingMinor: r?.totalAssetFundingMinor ?? 0,
        savingsMinor: (r?.totalIncomeMinor ?? 0) - (r?.totalConsumptionMinor ?? 0)
      };
    });

    const prevCatMap = new Map<string, number>();
    for (const node of prevReport?.consumptionTree ?? []) {
      if (node.depth === 0) prevCatMap.set(node.name, node.totalSpentMinor);
    }
    const varianceNames = new Set<string>(prevCatMap.keys());
    const currentCatMap = new Map<string, number>();
    for (const node of report?.consumptionTree ?? []) {
      if (node.depth === 0) {
        currentCatMap.set(node.name, node.totalSpentMinor);
        varianceNames.add(node.name);
      }
    }
    const categoryVariance: ReportCategoryVarianceItem[] = [...varianceNames]
      .map((name) => {
        const cur = currentCatMap.get(name) ?? 0;
        const prev = prevCatMap.get(name) ?? 0;
        return {
          name,
          currentMinor: cur,
          previousMinor: prev,
          deltaMinor: cur - prev
        };
      })
      .sort(
        (a, b) =>
          Math.max(b.currentMinor, b.previousMinor) - Math.max(a.currentMinor, a.previousMinor)
      )
      .slice(0, 8);

    return ReportsOverviewSchema.parse({
      month,
      prevMonth,
      report,
      prevReport,
      deltas: {
        incomeDeltaMinor: currentIncome - prevIncome,
        consumptionDeltaMinor: currentConsumption - prevConsumption,
        assetFundingDeltaMinor: currentFunding - prevFunding,
        savingsDeltaMinor: currentSavings - prevSavings,
        savingsRateBps:
          currentIncome > 0 ? Math.round((currentSavings / currentIncome) * 10_000) : null,
        prevSavingsRateBps: prevIncome > 0 ? Math.round((prevSavings / prevIncome) * 10_000) : null,
        rollingAvgConsumptionMinor,
        rollingAvgIncomeMinor
      },
      trend,
      categoryVariance
    });
  }
}
