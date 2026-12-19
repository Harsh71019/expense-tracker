"use client";

import { formatMinor, type TopCategorySpendItem } from "@treasury-ops/shared";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ChartCard, ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

function truncateCategoryLabel(label: string): string {
  return label.length > 18 ? `${label.slice(0, 17)}…` : label;
}

export function CategoriesChart({
  categories
}: Readonly<{ categories: readonly TopCategorySpendItem[] }>): ReactNode {
  const { privacyMode } = usePrivacy();
  if (categories.length === 0) return null;

  const tableView = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th className="py-2 pr-4 font-semibold">Category</th>
            <th className="py-2 px-3 text-right font-semibold">Txns</th>
            <th className="py-2 px-3 text-right font-semibold">Spent</th>
            <th className="py-2 pl-3 text-right font-semibold">Budget</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line font-mono">
          {categories.map((item) => (
            <tr key={item.categoryId} className="hover:bg-surface-muted/40">
              <td className="py-2 pr-4 font-medium text-foreground">{item.name}</td>
              <td className="tnum py-2 px-3 text-right text-foreground-muted">{item.txnCount}</td>
              <td className="tnum py-2 px-3 text-right text-foreground">
                {privacyMode ? "••••" : formatMinor(item.spentMinor)}
              </td>
              <td className="tnum py-2 pl-3 text-right text-foreground-muted">
                {item.limitMinor !== null
                  ? privacyMode
                    ? "••••"
                    : formatMinor(item.limitMinor)
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const chartHeight = Math.max(220, categories.length * 42);

  return (
    <ChartCard
      eyebrow="Distribution"
      title="Top expense categories"
      subtitle="Monthly spending across parent categories compared with active budget limits"
      spotlightColor="var(--color-accent)"
      table={tableView}
    >
      <div
        role="img"
        aria-label="Top expense categories bar chart"
        style={{ height: `${chartHeight}px` }}
        className="w-full min-w-0"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 640, height: chartHeight }}
        >
          <BarChart
            layout="vertical"
            data={[...categories]}
            margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 5" horizontal={false} stroke="var(--color-grid)" />
            <XAxis
              type="number"
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => formatChartAxisMinor(v, privacyMode)}
              tick={{
                fill: "var(--color-foreground-muted)",
                fontSize: 11,
                fontFamily: "var(--font-mono)"
              }}
            />
            <YAxis
              type="category"
              dataKey="name"
              axisLine={false}
              tickLine={false}
              width={136}
              tickFormatter={truncateCategoryLabel}
              tick={{
                fill: "var(--color-foreground-muted)",
                fontSize: 11,
                fontFamily: "var(--font-mono)"
              }}
            />
            <Tooltip content={<ChartTooltip />} />
            <Bar
              dataKey="spentMinor"
              name="Spent"
              fill="var(--color-accent)"
              radius={[0, 6, 6, 0]}
              isAnimationActive={false}
            />
            <Bar
              dataKey="limitMinor"
              name="Budget limit"
              fill="var(--color-surface-muted)"
              radius={[0, 6, 6, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
