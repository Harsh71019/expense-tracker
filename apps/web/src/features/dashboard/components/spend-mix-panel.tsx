"use client";

import type { DashboardRange, SpendMix } from "@treasury-ops/shared";
import { useState } from "react";
import type { ReactNode } from "react";

import { ChartCard } from "@/components/charts";
import { Money } from "@/components/ui/money";
import { PieChart } from "@/features/reports/components/pie-chart";

import { useSpendMix } from "../hooks/use-spend-mix";
import { RangeTabs } from "./range-tabs";

const ESSENTIAL_COLOR = "var(--color-chart-1)";
const LIFESTYLE_COLOR = "var(--color-chart-5)";
const UNCATEGORIZED_COLOR = "var(--color-reversed)";

type SpendMixPanelProps = Readonly<{
  initialSpendMix: SpendMix;
  initialRange: DashboardRange;
}>;

export function SpendMixPanel({ initialSpendMix, initialRange }: SpendMixPanelProps): ReactNode {
  const [range, setRange] = useState<DashboardRange>(initialRange);
  const query = useSpendMix(range, range === initialRange ? initialSpendMix : undefined);
  const mix = query.data ?? initialSpendMix;

  const legend = [
    {
      name: "Essentials",
      amountMinor: mix.essential.amountMinor,
      pct: mix.essential.pct,
      color: ESSENTIAL_COLOR
    },
    {
      name: "Lifestyle",
      amountMinor: mix.lifestyle.amountMinor,
      pct: mix.lifestyle.pct,
      color: LIFESTYLE_COLOR
    },
    ...(mix.uncategorized.amountMinor > 0
      ? [
          {
            name: "Uncategorized",
            amountMinor: mix.uncategorized.amountMinor,
            pct: mix.uncategorized.pct,
            color: UNCATEGORIZED_COLOR
          }
        ]
      : [])
  ];

  return (
    <ChartCard
      title="Spend mix"
      subtitle="Essentials vs. discretionary share"
      spotlightColor="var(--color-chart-5)"
      controls={<RangeTabs value={range} onChange={setRange} label="Spend mix range" />}
    >
      {mix.totalMinor === 0 ? (
        <p className="py-10 text-center text-sm text-foreground-muted">
          No spending in this range.
        </p>
      ) : (
        <>
          <div className="flex justify-center py-1">
            <PieChart
              slices={legend.map((entry) => ({ value: entry.amountMinor, color: entry.color }))}
              size={180}
            />
          </div>
          <div className="mt-5 flex flex-col gap-3">
            {legend.map((entry) => (
              <div key={entry.name} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-3">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: entry.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">{entry.name}</p>
                    <p className="text-xs text-foreground-muted">
                      {Math.round(entry.pct)}% of spending
                    </p>
                  </div>
                  <Money minor={entry.amountMinor} size="sm" />
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full transition-[width] duration-500 ease-out"
                    style={{
                      width: `${Math.max(2, Math.min(100, entry.pct))}%`,
                      backgroundColor: entry.color
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </ChartCard>
  );
}
