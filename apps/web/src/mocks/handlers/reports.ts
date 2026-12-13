import { buildCategoryRollupNodes } from "@treasury-ops/shared";
import type { HttpHandler } from "msw";

import { findMonthlyRollup, toCategoryRollupNodeDtos } from "../data/store";
import { mockProblem } from "../data/problem";
import type { MockHttp, MockStore } from "./types";

export function reportHandlers(http: MockHttp, store: MockStore): HttpHandler[] {
  return [
    http.get("/v1/reports/overview", ({ query, response }) => {
      const month = query.get("month") ?? "2026-07";
      const rollup = findMonthlyRollup(store, month);
      const report =
        rollup === undefined
          ? null
          : {
              ...rollup,
              consumptionTree: toCategoryRollupNodeDtos(
                buildCategoryRollupNodes(store.categories, rollup.consumptionByCategory)
              )
            };
      const curIncome = report?.totalIncomeMinor ?? 0;
      const curCons = report?.totalConsumptionMinor ?? 0;
      return response(200).json({
        month,
        prevMonth: "2026-06",
        report,
        prevReport: null,
        deltas: {
          incomeDeltaMinor: curIncome,
          consumptionDeltaMinor: curCons,
          assetFundingDeltaMinor: report?.totalAssetFundingMinor ?? 0,
          savingsDeltaMinor: curIncome - curCons,
          savingsRateBps:
            curIncome > 0 ? Math.round(((curIncome - curCons) / curIncome) * 10_000) : null,
          prevSavingsRateBps: null,
          rollingAvgConsumptionMinor: curCons,
          rollingAvgIncomeMinor: curIncome
        },
        trend: [
          {
            month,
            label: month,
            incomeMinor: curIncome,
            consumptionMinor: curCons,
            assetFundingMinor: report?.totalAssetFundingMinor ?? 0,
            savingsMinor: curIncome - curCons
          }
        ],
        categoryVariance: []
      });
    }),

    http.get("/v1/reports/monthly/{month}", ({ params, response }) => {
      const rollup = findMonthlyRollup(store, params.month);
      if (rollup === undefined) {
        return response(404).json(
          mockProblem(404, "common.not_found", "Monthly rollup not found.")
        );
      }
      return response(200).json({
        ...rollup,
        consumptionTree: toCategoryRollupNodeDtos(
          buildCategoryRollupNodes(store.categories, rollup.consumptionByCategory)
        )
      });
    })
  ];
}
