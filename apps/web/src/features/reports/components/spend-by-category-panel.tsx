import type { MonthlyReport } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";

import { rollupCategoryMeta, rootsWithSpend } from "../model/rollup-category";
import { PieChart } from "./pie-chart";

type SpendByCategoryPanelProps = Readonly<{ rollup: MonthlyReport }>;

export function SpendByCategoryPanel({ rollup }: SpendByCategoryPanelProps): ReactNode {
  const total = rollup.totalConsumptionMinor || 1;

  const rows = rootsWithSpend(rollup.consumptionTree).map((node) => ({
    key: node.categoryId ?? "uncategorized",
    meta: rollupCategoryMeta(node),
    spentMinor: node.totalSpentMinor
  }));

  return (
    <SpotlightCard spotlightColor="var(--color-chart-5)" spotlightSize={380} className="p-5 sm:p-6">
      <p className="text-base font-bold tracking-tight text-foreground">Spend by category</p>
      <p className="mt-0.5 text-xs text-foreground-muted">Share of monthly consumption</p>
      <div className="mt-3">
        <PieChart
          slices={rows.map((row) => ({ value: row.spentMinor, color: row.meta.color }))}
          size={190}
        />
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {rows.map((row) => {
          const pct = Math.round((row.spentMinor / total) * 100);
          return (
            <div key={row.key} className="flex flex-col gap-1">
              <div className="flex items-center gap-2.5">
                <span
                  style={{ background: row.meta.color }}
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  aria-hidden="true"
                />
                <span className="text-[13px] font-medium text-foreground">{row.meta.name}</span>
                <div className="flex-1" />
                <span className="tnum font-mono text-xs font-semibold text-foreground-muted">
                  {pct}%
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(2, pct)}%`, background: row.meta.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </SpotlightCard>
  );
}
