"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type RetirementSimulateResponse
} from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { RubberSegment } from "@/components/bits";
import { ChartCard, ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const VALUE_MODES = [
  { value: "real", label: "Today's ₹" },
  { value: "nominal", label: "Future ₹" }
] as const;

type ValueMode = (typeof VALUE_MODES)[number]["value"];

export type RetirementChartsProps = Readonly<{
  simulation: RetirementSimulateResponse;
}>;

export function RetirementCharts({ simulation }: RetirementChartsProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [valueMode, setValueMode] = useState<ValueMode>("real");

  const fmtExact = (minor: number): string => (privacyMode ? "₹ ••••••" : formatMinor(minor));
  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const series = simulation.yearlySeries.map((point) => ({
    ...point,
    yearLabel: `Yr ${point.year}`,
    corpusDisplayMinor:
      valueMode === "real" ? point.endingCorpusRealMinor : point.endingCorpusNominalMinor,
    passiveDisplayMinor:
      valueMode === "real"
        ? point.monthlyPassiveIncomeRealMinor
        : point.monthlyPassiveIncomeNominalMinor,
    expenseDisplayMinor:
      valueMode === "real"
        ? simulation.input.targetMonthlyExpenseMinor
        : point.inflationAdjustedMonthlyExpenseMinor
  }));

  const corpusTable = (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby="retirement-corpus-table-caption"
      className="max-h-[320px] overflow-auto rounded-xl border border-line"
    >
      <table className="w-full border-separate border-spacing-0 text-left text-xs">
        <caption id="retirement-corpus-table-caption" className="sr-only">
          Year-by-year projected savings and retirement corpus
        </caption>
        <thead className="sticky top-0 z-10 bg-surface-elevated/95 backdrop-blur-sm">
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Year
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Monthly Save
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Principal
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Future Corpus
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Today&apos;s ₹
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {simulation.yearlySeries.map((row) => (
            <tr key={row.year} className="transition-colors hover:bg-surface-muted/40">
              <th scope="row" className="tnum px-3 py-2.5 font-semibold text-foreground">
                Year {row.year}
              </th>
              <td className="tnum px-3 py-2.5 text-right text-foreground">
                {fmtCompact(row.monthlySavingsMinor)}
              </td>
              <td className="tnum px-3 py-2.5 text-right text-foreground-muted">
                {fmtCompact(row.cumulativeContributedMinor)}
              </td>
              <td className="tnum px-3 py-2.5 text-right font-medium text-foreground">
                {fmtExact(row.endingCorpusNominalMinor)}
              </td>
              <td className="tnum px-3 py-2.5 text-right font-medium text-income">
                {fmtExact(row.endingCorpusRealMinor)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const passiveTable = (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby="retirement-passive-table-caption"
      className="max-h-[320px] overflow-auto rounded-xl border border-line"
    >
      <table className="w-full border-separate border-spacing-0 text-left text-xs">
        <caption id="retirement-passive-table-caption" className="sr-only">
          Monthly passive income vs living expense coverage by year
        </caption>
        <thead className="sticky top-0 z-10 bg-surface-elevated/95 backdrop-blur-sm">
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Year
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Passive / mo (Today&apos;s ₹)
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Passive / mo (Future ₹)
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Expense / mo
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Coverage
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {simulation.yearlySeries.map((row) => (
            <tr key={row.year} className="transition-colors hover:bg-surface-muted/40">
              <th scope="row" className="tnum px-3 py-2.5 font-semibold text-foreground">
                Year {row.year}
              </th>
              <td className="tnum px-3 py-2.5 text-right font-medium text-income">
                {fmtExact(row.monthlyPassiveIncomeRealMinor)}
              </td>
              <td className="tnum px-3 py-2.5 text-right text-foreground">
                {fmtExact(row.monthlyPassiveIncomeNominalMinor)}
              </td>
              <td className="tnum px-3 py-2.5 text-right text-foreground-muted">
                {fmtExact(row.inflationAdjustedMonthlyExpenseMinor)}
              </td>
              <td
                className={`tnum px-3 py-2.5 text-right font-semibold ${
                  row.expenseCoveragePct >= 100 ? "text-income" : "text-foreground"
                }`}
              >
                {row.expenseCoveragePct.toFixed(0)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const modeSwitcher = (
    <RubberSegment
      options={VALUE_MODES}
      value={valueMode}
      onChange={setValueMode}
      ariaLabel="Purchasing power mode"
      role="tablist"
      size="sm"
    />
  );

  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-2">
      <ChartCard
        eyebrow="Wealth Accumulation"
        title="Corpus growth vs money saved"
        subtitle={
          valueMode === "real"
            ? "Inflation-adjusted corpus in today's purchasing power vs cumulative principal"
            : "Projected future rupee corpus vs cumulative principal contributed"
        }
        controls={modeSwitcher}
        spotlightColor="var(--color-chart-2)"
        table={corpusTable}
        legend={
          <>
            <span className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
              <span className="h-2.5 w-2.5 rounded-full bg-income" aria-hidden="true" />
              {valueMode === "real" ? "Corpus (Today's ₹)" : "Corpus (Future ₹)"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
              Total Saved + Starting
            </span>
          </>
        }
      >
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="retirementCorpusFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-income)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--color-income)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
              <XAxis
                dataKey="yearLabel"
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={18}
              />
              <YAxis
                width={56}
                tickFormatter={(val: number) => formatChartAxisMinor(val, privacyMode)}
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                content={<ChartTooltip formatValue={(minor) => formatSignedCompactMinor(minor)} />}
              />
              <Area
                type="monotone"
                dataKey="corpusDisplayMinor"
                name={valueMode === "real" ? "Corpus (Today's ₹)" : "Corpus (Future ₹)"}
                stroke="var(--color-income)"
                strokeWidth={2.5}
                fill="url(#retirementCorpusFill)"
              />
              <Line
                type="monotone"
                dataKey="cumulativeContributedMinor"
                name="Total Saved"
                stroke="var(--color-accent)"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard
        eyebrow="Retirement Crossover"
        title="Monthly passive income vs living expense"
        subtitle="When the green income curve crosses your monthly expense line, your corpus sustains retirement"
        spotlightColor="var(--color-income)"
        table={passiveTable}
        legend={
          <>
            <span className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
              <span className="h-2.5 w-2.5 rounded-full bg-income" aria-hidden="true" />
              Passive Income / mo
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
              <span className="h-2.5 w-2.5 rounded-full bg-expense" aria-hidden="true" />
              Target Living Expense / mo
            </span>
          </>
        }
      >
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="retirementPassiveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-income)" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="var(--color-income)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
              <XAxis
                dataKey="yearLabel"
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={18}
              />
              <YAxis
                width={56}
                tickFormatter={(val: number) => formatChartAxisMinor(val, privacyMode)}
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                content={<ChartTooltip formatValue={(minor) => formatSignedCompactMinor(minor)} />}
              />
              <Area
                type="monotone"
                dataKey="passiveDisplayMinor"
                name={
                  valueMode === "real" ? "Passive Income (Today's ₹)" : "Passive Income (Future ₹)"
                }
                stroke="var(--color-income)"
                strokeWidth={2.5}
                fill="url(#retirementPassiveFill)"
              />
              <Line
                type="monotone"
                dataKey="expenseDisplayMinor"
                name={
                  valueMode === "real" ? "Target Expense (Today's ₹)" : "Target Expense (Future ₹)"
                }
                stroke="var(--color-expense)"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
}
