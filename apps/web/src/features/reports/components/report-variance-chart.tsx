"use client";

import { formatMinor, formatSignedCompactMinor, type ReportsOverview } from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { RubberSegment } from "@/components/bits";
import { ChartCard, ChartTooltip } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type ChartViewMode = "trend" | "variance";

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function ReportVarianceChart({
  overview
}: Readonly<{ overview: ReportsOverview }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<ChartViewMode>("trend");

  const tableView =
    mode === "trend" ? (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
              <th className="py-2 pr-4 font-semibold">Month</th>
              <th className="py-2 px-3 text-right font-semibold">Income</th>
              <th className="py-2 px-3 text-right font-semibold">Consumption</th>
              <th className="py-2 px-3 text-right font-semibold">Asset Funding</th>
              <th className="py-2 pl-3 text-right font-semibold">Savings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line font-mono">
            {overview.trend.map((point) => (
              <tr key={point.month} className="hover:bg-surface-muted/40">
                <td className="py-2 pr-4 font-medium text-foreground">{point.label}</td>
                <td className="tnum py-2 px-3 text-right text-income">
                  {privacyMode ? "••••" : formatMinor(point.incomeMinor)}
                </td>
                <td className="tnum py-2 px-3 text-right text-foreground">
                  {privacyMode ? "••••" : formatMinor(point.consumptionMinor)}
                </td>
                <td className="tnum py-2 px-3 text-right text-foreground-muted">
                  {privacyMode ? "••••" : formatMinor(point.assetFundingMinor)}
                </td>
                <td className="tnum py-2 pl-3 text-right font-semibold text-foreground">
                  {privacyMode ? "••••" : formatSignedCompactMinor(point.savingsMinor)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
              <th className="py-2 pr-4 font-semibold">Category</th>
              <th className="py-2 px-3 text-right font-semibold">{overview.prevMonth}</th>
              <th className="py-2 px-3 text-right font-semibold">{overview.month}</th>
              <th className="py-2 pl-3 text-right font-semibold">MoM Delta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line font-mono">
            {overview.categoryVariance.map((item) => (
              <tr key={item.name} className="hover:bg-surface-muted/40">
                <td className="py-2 pr-4 font-medium text-foreground">{item.name}</td>
                <td className="tnum py-2 px-3 text-right text-foreground-muted">
                  {privacyMode ? "••••" : formatMinor(item.previousMinor)}
                </td>
                <td className="tnum py-2 px-3 text-right text-foreground">
                  {privacyMode ? "••••" : formatMinor(item.currentMinor)}
                </td>
                <td
                  className={`tnum py-2 pl-3 text-right font-semibold ${
                    item.deltaMinor > 0 ? "text-expense" : "text-income"
                  }`}
                >
                  {privacyMode ? "••••" : formatSignedCompactMinor(item.deltaMinor)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  return (
    <ChartCard
      eyebrow={mode === "trend" ? "Multi-month comparison" : "Category MoM variance"}
      title={
        mode === "trend"
          ? "4-month income vs consumption trend"
          : `Category shift (${overview.prevMonth} → ${overview.month})`
      }
      subtitle="3-month rolling average comparison from cached monthly rollups"
      spotlightColor="var(--color-chart-1)"
      controls={
        <RubberSegment<ChartViewMode>
          ariaLabel="Report chart mode"
          size="sm"
          value={mode}
          onChange={setMode}
          options={[
            { value: "trend", label: "4M Trend" },
            { value: "variance", label: "MoM Variance" }
          ]}
        />
      }
      table={tableView}
    >
      {mode === "trend" ? (
        <div
          role="img"
          aria-label="4-month income and consumption bar chart"
          className="h-[240px] w-full min-w-0"
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 640, height: 240 }}
          >
            <BarChart
              data={[...overview.trend]}
              margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={{
                  fill: "var(--color-foreground-muted)",
                  fontSize: 11,
                  fontFamily: "var(--font-mono)"
                }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={56}
                tickFormatter={(v: number) => formatYAxisTick(v, privacyMode)}
                tick={{
                  fill: "var(--color-foreground-muted)",
                  fontSize: 11,
                  fontFamily: "var(--font-mono)"
                }}
              />
              <Tooltip content={<ChartTooltip />} />
              <Bar
                dataKey="incomeMinor"
                name="Income"
                fill="var(--color-income)"
                radius={[6, 6, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="consumptionMinor"
                name="Consumption"
                fill="var(--color-expense)"
                radius={[6, 6, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="assetFundingMinor"
                name="Asset Funding"
                fill="var(--color-accent)"
                radius={[6, 6, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : overview.categoryVariance.length === 0 ? (
        <p className="py-10 text-center text-sm text-foreground-muted">
          No category spending data available for comparison.
        </p>
      ) : (
        <div
          role="img"
          aria-label="Category spending comparison with previous month"
          style={{ height: `${Math.max(240, overview.categoryVariance.length * 42)}px` }}
          className="w-full min-w-0"
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{
              width: 640,
              height: Math.max(240, overview.categoryVariance.length * 42)
            }}
          >
            <BarChart
              layout="vertical"
              data={[...overview.categoryVariance]}
              margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 5" horizontal={false} stroke="var(--color-grid)" />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => formatYAxisTick(v, privacyMode)}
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
                tickFormatter={(label: string) =>
                  label.length > 18 ? `${label.slice(0, 17)}…` : label
                }
                tick={{
                  fill: "var(--color-foreground-muted)",
                  fontSize: 11,
                  fontFamily: "var(--font-mono)"
                }}
              />
              <Tooltip content={<ChartTooltip />} />
              <Bar
                dataKey="previousMinor"
                name={overview.prevMonth}
                fill="var(--color-surface-muted)"
                radius={[0, 6, 6, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="currentMinor"
                name={overview.month}
                fill="var(--color-chart-1)"
                radius={[0, 6, 6, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
