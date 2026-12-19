"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type BudgetsOverviewResponse
} from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { BorderGlow, RubberSegment } from "@/components/bits";
import { ChartCard, ChartTooltip } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { monthLabel } from "../model/presentation";

type ChartMode = "categories" | "trend";

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function BudgetsAnalyticsPanel({
  data
}: Readonly<{ data: BudgetsOverviewResponse }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const [chartMode, setChartMode] = useState<ChartMode>("categories");
  const { summary } = data;

  const actualPct = Math.min(100, Math.round(summary.overallUtilizationBps / 100));
  const actualRawPct = (summary.overallUtilizationBps / 100).toFixed(1);
  const expectedPct = Math.min(100, Math.round(summary.expectedUtilizationBps / 100));
  const paceDeltaBps = summary.overallUtilizationBps - summary.expectedUtilizationBps;
  const aheadOfPace = paceDeltaBps > 500;

  const tableView =
    chartMode === "categories" ? (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
              <th className="py-2 pr-4 font-semibold">Category</th>
              <th className="py-2 px-3 text-right font-semibold">Limit</th>
              <th className="py-2 px-3 text-right font-semibold">Spent</th>
              <th className="py-2 pl-3 text-right font-semibold">Used</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line font-mono">
            {data.chartItems.map((item) => (
              <tr key={item.categoryId} className="hover:bg-surface-muted/40">
                <td className="py-2 pr-4 font-medium text-foreground">{item.categoryName}</td>
                <td className="tnum py-2 px-3 text-right text-foreground-muted">
                  {privacyMode ? "••••" : formatMinor(item.limitMinor)}
                </td>
                <td className="tnum py-2 px-3 text-right text-foreground">
                  {privacyMode ? "••••" : formatMinor(item.spentMinor)}
                </td>
                <td className="tnum py-2 pl-3 text-right font-semibold text-foreground">
                  {(item.utilizationBps / 100).toFixed(0)}%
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
              <th className="py-2 pr-4 font-semibold">Month</th>
              <th className="py-2 px-3 text-right font-semibold">Planned</th>
              <th className="py-2 px-3 text-right font-semibold">Budgeted</th>
              <th className="py-2 pl-3 text-right font-semibold">Unbudgeted</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line font-mono">
            {data.trend.map((point) => (
              <tr key={point.month} className="hover:bg-surface-muted/40">
                <td className="py-2 pr-4 font-medium text-foreground">{point.label}</td>
                <td className="tnum py-2 px-3 text-right text-foreground-muted">
                  {privacyMode ? "••••" : formatMinor(point.plannedMinor)}
                </td>
                <td className="tnum py-2 px-3 text-right text-foreground">
                  {privacyMode ? "••••" : formatMinor(point.spentMinor)}
                </td>
                <td className="tnum py-2 pl-3 text-right text-foreground-muted">
                  {privacyMode ? "••••" : formatMinor(point.unbudgetedMinor)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <BorderGlow
        glowColor={aheadOfPace ? "var(--color-expense)" : "var(--color-income)"}
        className="flex flex-col justify-between p-6 lg:col-span-2"
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-2xs font-semibold tracking-[1.3px] text-foreground-muted uppercase">
              Monthly pace gauge
            </p>
            <Badge variant={aheadOfPace ? "problem" : "success"}>
              {aheadOfPace ? "Running hot" : "On pace"}
            </Badge>
          </div>

          <div className="mt-4 flex items-baseline justify-between gap-2">
            <div>
              <p className="tnum font-mono text-3xl font-bold tracking-tight text-foreground">
                {actualRawPct}%
              </p>
              <p className="mt-1 text-xs text-foreground-muted">
                spent across {monthLabel(data.period)} vs{" "}
                <span className="tnum font-mono font-semibold text-foreground">{expectedPct}%</span>{" "}
                calendar elapsed ({summary.daysElapsed}/{summary.daysInMonth}d)
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2">
            <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  summary.overallUtilizationBps >= 10_000
                    ? "bg-expense"
                    : aheadOfPace
                      ? "bg-warning"
                      : "bg-income"
                }`}
                style={{ width: `${actualPct}%` }}
              />
              <div
                title={`Calendar pace (${expectedPct}%)`}
                className="absolute top-0 bottom-0 w-0.5 bg-foreground"
                style={{ left: `${expectedPct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-mono text-2xs text-foreground-muted">
              <span className="shrink-0">0%</span>
              <span className="text-center">Benchmark: {expectedPct}%</span>
              <span className="shrink-0">100%</span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2 border-t border-line pt-4">
          <div className="min-w-0 rounded-2xl border border-line bg-surface-muted/45 px-1.5 py-2.5 text-center xl:p-3">
            <p className="tnum font-mono text-lg font-bold text-income">{summary.onTrackCount}</p>
            <p className="mt-0.5 text-[11px] leading-tight font-medium text-foreground-muted">
              On track
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-line bg-surface-muted/45 px-1.5 py-2.5 text-center xl:p-3">
            <p className="tnum font-mono text-lg font-bold text-warning">
              {summary.approachingCount}
            </p>
            <p className="mt-0.5 text-[11px] leading-tight font-medium text-foreground-muted">
              Approaching
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-line bg-surface-muted/45 px-1.5 py-2.5 text-center xl:p-3">
            <p className="tnum font-mono text-lg font-bold text-expense">{summary.reachedCount}</p>
            <p className="mt-0.5 text-[11px] leading-tight font-medium text-foreground-muted">
              Reached
            </p>
          </div>
        </div>
      </BorderGlow>

      <div className="lg:col-span-3">
        <ChartCard
          eyebrow={chartMode === "categories" ? "Budgeted vs actual" : "Adherence history"}
          title={
            chartMode === "categories" ? "Category limits vs spending" : "6-month adherence trend"
          }
          subtitle={
            chartMode === "categories"
              ? `Top budgeted categories for ${monthLabel(data.period)}`
              : "Planned limit vs budgeted and unbudgeted spend"
          }
          spotlightColor="var(--color-chart-1)"
          controls={
            <RubberSegment<ChartMode>
              ariaLabel="Budget chart view"
              size="sm"
              value={chartMode}
              onChange={setChartMode}
              options={[
                { value: "categories", label: "Categories" },
                { value: "trend", label: "6M Trend" }
              ]}
            />
          }
          table={tableView}
        >
          {chartMode === "categories" ? (
            data.chartItems.length === 0 ? (
              <p className="py-10 text-center text-sm text-foreground-muted">
                No active budgets to plot for {monthLabel(data.period)}.
              </p>
            ) : (
              <div
                role="img"
                aria-label="Budgeted limit versus actual spend by category"
                className="h-[245px] w-full min-w-0"
              >
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  initialDimension={{ width: 620, height: 245 }}
                >
                  <BarChart
                    data={[...data.chartItems]}
                    margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 5"
                      vertical={false}
                      stroke="var(--color-grid)"
                    />
                    <XAxis
                      dataKey="categoryName"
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
                      dataKey="limitMinor"
                      name="Limit"
                      fill="var(--color-chart-1)"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="spentMinor"
                      name="Spent"
                      fill="var(--color-warning)"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )
          ) : (
            <div
              role="img"
              aria-label="6-month budget adherence bar chart"
              className="h-[245px] w-full min-w-0"
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 620, height: 245 }}
              >
                <BarChart
                  data={[...data.trend]}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 5"
                    vertical={false}
                    stroke="var(--color-grid)"
                  />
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
                    dataKey="plannedMinor"
                    name="Planned"
                    fill="var(--color-chart-1)"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="spentMinor"
                    name="Budgeted spend"
                    fill="var(--color-income)"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="unbudgetedMinor"
                    name="Unbudgeted"
                    fill="var(--color-chart-4)"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
