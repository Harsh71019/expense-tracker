"use client";

import { formatMinor, formatSignedCompactMinor, type LifetimeYearRow } from "@treasury-ops/shared";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ChartCard, ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

export type YearlyJourneyPanelProps = Readonly<{
  yearly: readonly LifetimeYearRow[];
}>;

export function YearlyJourneyPanel({ yearly }: YearlyJourneyPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);
  const fmtExact = (minor: number): string => (privacyMode ? "₹ ••••" : formatMinor(minor));

  const chartData = yearly.map((row) => ({
    year: String(row.year),
    earnedMinor: row.earnedMinor,
    spentMinor: row.spentMinor,
    investedMinor: row.investedMinor
  }));

  const legend = (
    <>
      <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
        <span className="h-2.5 w-2.5 rounded-sm bg-income" aria-hidden="true" />
        Earned
      </span>
      <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
        <span className="h-2.5 w-2.5 rounded-sm bg-expense" aria-hidden="true" />
        Spent
      </span>
      <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
        <span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-chart-4)]" aria-hidden="true" />
        Invested
      </span>
    </>
  );

  const tableView = (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby="yearly-journey-table-caption"
      className="max-h-[340px] overflow-auto rounded-xl border border-line"
    >
      <table className="w-full border-separate border-spacing-0 text-left text-xs">
        <caption id="yearly-journey-table-caption" className="sr-only">
          Year-by-year earned, salary, freelance, spent, invested, and saved breakdown
        </caption>
        <thead className="sticky top-0 z-10 bg-surface-elevated/95 backdrop-blur-sm">
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Year
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Earned
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Salary
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Freelance
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Spent
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Invested
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Saved
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Rate
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {[...yearly].reverse().map((row) => (
            <tr key={row.year} className="transition-colors hover:bg-surface-muted/40">
              <th scope="row" className="tnum px-3 py-2.5 font-semibold text-foreground">
                {row.year}
              </th>
              <td className="tnum px-3 py-2.5 text-right font-medium text-income">
                {fmtExact(row.earnedMinor)}
              </td>
              <td className="tnum px-3 py-2.5 text-right text-foreground-muted">
                {row.salaryMinor > 0 ? fmtCompact(row.salaryMinor) : "—"}
              </td>
              <td className="tnum px-3 py-2.5 text-right text-foreground-muted">
                {row.freelanceMinor > 0 ? fmtCompact(row.freelanceMinor) : "—"}
              </td>
              <td className="tnum px-3 py-2.5 text-right text-expense">
                {fmtExact(row.spentMinor)}
              </td>
              <td className="tnum px-3 py-2.5 text-right text-[var(--color-chart-4)]">
                {row.investedMinor > 0 ? fmtCompact(row.investedMinor) : "—"}
              </td>
              <td
                className={`tnum px-3 py-2.5 text-right font-semibold ${
                  row.savedMinor >= 0 ? "text-income" : "text-expense"
                }`}
              >
                {fmtCompact(row.savedMinor)}
              </td>
              <td className="tnum px-3 py-2.5 text-right font-mono text-foreground-muted">
                {row.savingsRatePct === null ? "—" : `${Math.round(row.savingsRatePct)}%`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <ChartCard
      eyebrow="Multi-Year Ledger"
      title="Year-by-year financial journey"
      subtitle="Annual earned income, consumption spend, and investments across every tracked year."
      legend={legend}
      table={tableView}
      spotlightColor="var(--color-income)"
    >
      <div className="relative min-h-[280px] w-full flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minHeight={280}
            initialDimension={{ width: 720, height: 280 }}
          >
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="var(--color-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="year"
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={64}
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                tickFormatter={(v: number) => formatChartAxisMinor(v, privacyMode)}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTooltip formatValue={formatMinor} />} />
              <Bar
                dataKey="earnedMinor"
                name="Earned"
                fill="var(--color-income)"
                radius={[6, 6, 0, 0]}
                maxBarSize={24}
              />
              <Bar
                dataKey="spentMinor"
                name="Spent"
                fill="var(--color-expense)"
                radius={[6, 6, 0, 0]}
                maxBarSize={24}
              />
              <Bar
                dataKey="investedMinor"
                name="Invested"
                fill="var(--color-chart-4)"
                radius={[6, 6, 0, 0]}
                maxBarSize={24}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </ChartCard>
  );
}
