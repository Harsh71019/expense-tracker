"use client";

import type { CategoryRollupNode, DashboardRange, TopSpendingItem } from "@treasury-ops/shared";
import { useState } from "react";
import type { ReactNode } from "react";

import { AnimatedList, AnimatedListItem, SpotlightCard } from "@/components/bits";
import { Money } from "@/components/ui/money";
import { CategoryRollupRows, IconGlyph } from "@/features/categories";

import { useTopSpending } from "../hooks/use-top-spending";
import { TOP_SPENDING_LIMIT } from "../model/defaults";
import { RangeTabs } from "./range-tabs";

const FALLBACK_COLOR = "#737a8c";

function rollupRootFor(item: TopSpendingItem): CategoryRollupNode {
  return {
    ...(item.categoryId === undefined ? {} : { categoryId: item.categoryId }),
    depth: 0,
    name: item.name,
    isArchived: item.isArchived,
    directSpentMinor: item.directAmountMinor,
    directIncomeMinor: 0,
    directTxnCount: 0,
    totalSpentMinor: item.amountMinor,
    totalIncomeMinor: 0,
    totalTxnCount: item.txnCount
  };
}

type TopSpendingPanelProps = Readonly<{
  initialItems: TopSpendingItem[];
  initialRange: DashboardRange;
}>;

export function TopSpendingPanel({ initialItems, initialRange }: TopSpendingPanelProps): ReactNode {
  const [range, setRange] = useState<DashboardRange>(initialRange);
  const query = useTopSpending(
    range,
    TOP_SPENDING_LIMIT,
    range === initialRange ? initialItems : undefined
  );
  const items = query.data ?? initialItems;
  const total = items.reduce((sum, item) => sum + item.amountMinor, 0);
  const max = Math.max(...items.map((item) => item.amountMinor), 1);

  return (
    <SpotlightCard spotlightColor="var(--color-chart-3)" spotlightSize={420} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-foreground">Top spending</h2>
          <p className="mt-0.5 text-xs text-foreground-muted">Highest outflow categories</p>
        </div>
        <Money minor={total} size="sm" />
      </div>
      <div className="mt-3">
        <RangeTabs value={range} onChange={setRange} label="Top spending range" />
      </div>
      {items.length === 0 ? (
        <p className="mt-8 text-center text-sm text-foreground-muted">No spending in this range.</p>
      ) : (
        <AnimatedList className="mt-5 flex flex-col gap-4">
          {items.map((item, index) => {
            const color = item.color ?? FALLBACK_COLOR;
            const pct = total === 0 ? 0 : Math.round((item.amountMinor / total) * 100);
            return (
              <AnimatedListItem key={item.categoryId ?? item.name} index={index}>
                <div className="mb-2 flex items-center gap-2.5">
                  <span className="tnum w-4 shrink-0 font-mono text-xs font-bold text-foreground-muted">
                    {index + 1}
                  </span>
                  <span
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-xl border border-line"
                    style={{ background: `${color}24` }}
                  >
                    <IconGlyph value={item.icon ?? "∅"} size={14} />
                  </span>
                  <span className="text-sm font-semibold text-foreground">{item.name}</span>
                  <div className="flex-1" />
                  <Money minor={item.amountMinor} size="sm" />
                  <span className="tnum w-9 text-right font-mono text-2xs text-foreground-muted">
                    {pct}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full transition-[width] duration-500 ease-out"
                    style={{ width: `${(item.amountMinor / max) * 100}%`, background: color }}
                  />
                </div>
                <CategoryRollupRows root={rollupRootFor(item)} descendants={item.children} />
              </AnimatedListItem>
            );
          })}
        </AnimatedList>
      )}
    </SpotlightCard>
  );
}
