"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type LifetimeSalaryProgression
} from "@treasury-ops/shared";
import { ArrowUpRight, TrendingUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  Area,
  Bar,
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

const MODE_OPTIONS = [
  { value: "yearly", label: "Yearly" },
  { value: "monthly", label: "Monthly" }
] as const;

type SalaryChartMode = (typeof MODE_OPTIONS)[number]["value"];

function formatMonthLabel(month: string): string {
  const [yPart, mPart] = month.split("-");
  const date = new Date(Date.UTC(Number(yPart), Number(mPart) - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC"
  }).format(date);
}

export type SalaryProgressionPanelProps = Readonly<{
  progression: LifetimeSalaryProgression;
}>;

export function SalaryProgressionPanel({ progression }: SalaryProgressionPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<SalaryChartMode>("yearly");

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);
  const fmtExact = (minor: number): string => (privacyMode ? "₹ ••••" : formatMinor(minor));

  if (progression.yearly.length === 0) {
    return (
      <ChartCard
        eyebrow="Career Trajectory"
        title="Salary progression"
        subtitle="Categorize salary credits under Salary to unlock your career earnings curve."
        spotlightColor="var(--color-accent)"
      >
        <div className="grid min-h-[200px] place-items-center rounded-2xl border border-dashed border-line text-sm text-foreground-muted">
          No salary credits recorded yet
        </div>
      </ChartCard>
    );
  }

  const firstYear = progression.yearly[0];
  const latestYear = progression.yearly[progression.yearly.length - 1];

  const subtitle =
    firstYear !== undefined && latestYear !== undefined && progression.growthMultiple !== null
      ? `Average monthly salary grew ${progression.growthMultiple}× from ${firstYear.year} to ${latestYear.year}`
      : `${progression.paycheckCount} salary credits tracked`;

  const tableView =
    mode === "yearly" ? (
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="salary-progression-table-caption"
        className="max-h-[320px] overflow-auto rounded-xl border border-line"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs">
          <caption id="salary-progression-table-caption" className="sr-only">
            Annual salary progression and year-over-year growth
          </caption>
          <thead className="sticky top-0 z-10 bg-surface-elevated/95 backdrop-blur-sm">
            <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
              <th scope="col" className="px-3 py-2.5 font-semibold">
                Year
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Annual Total
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Avg / Month
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Peak Month
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Months
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                YoY Avg
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {progression.yearly.map((row) => (
              <tr key={row.year} className="transition-colors hover:bg-surface-muted/40">
                <th scope="row" className="tnum px-3 py-2.5 font-semibold text-foreground">
                  {row.year}
                </th>
                <td className="tnum px-3 py-2.5 text-right font-medium text-foreground">
                  {fmtExact(row.totalMinor)}
                </td>
                <td className="tnum px-3 py-2.5 text-right text-foreground">
                  {fmtCompact(row.avgMonthlyMinor)}
                </td>
                <td className="tnum px-3 py-2.5 text-right text-foreground-muted">
                  {fmtCompact(row.maxMonthMinor)}
                </td>
                <td className="tnum px-3 py-2.5 text-right text-foreground-muted">
                  {row.monthsPaid}
                </td>
                <td className="tnum px-3 py-2.5 text-right font-mono">
                  {row.yoyGrowthPct === null ? (
                    <span className="text-foreground-muted">—</span>
                  ) : (
                    <span className={row.yoyGrowthPct >= 0 ? "text-income" : "text-expense"}>
                      {row.yoyGrowthPct >= 0 ? "+" : ""}
                      {Math.round(row.yoyGrowthPct)}%
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="salary-progression-table-caption"
        className="max-h-[320px] overflow-auto rounded-xl border border-line"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs">
          <caption id="salary-progression-table-caption" className="sr-only">
            Monthly salary credits and month-over-month change
          </caption>
          <thead className="sticky top-0 z-10 bg-surface-elevated/95 backdrop-blur-sm">
            <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
              <th scope="col" className="px-3 py-2.5 font-semibold">
                Month
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Salary
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                Credits
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                MoM
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {progression.monthly.map((row, index) => {
              const prev = index > 0 ? progression.monthly[index - 1] : undefined;
              const momPct =
                prev !== undefined && prev.amountMinor > 0
                  ? ((row.amountMinor - prev.amountMinor) / prev.amountMinor) * 100
                  : null;
              return (
                <tr key={row.month} className="transition-colors hover:bg-surface-muted/40">
                  <th scope="row" className="tnum px-3 py-2.5 font-semibold text-foreground">
                    {formatMonthLabel(row.month)}
                  </th>
                  <td className="tnum px-3 py-2.5 text-right font-medium text-foreground">
                    {fmtExact(row.amountMinor)}
                  </td>
                  <td className="tnum px-3 py-2.5 text-right text-foreground-muted">
                    {row.txnCount}
                  </td>
                  <td className="tnum px-3 py-2.5 text-right font-mono">
                    {momPct === null ? (
                      <span className="text-foreground-muted">—</span>
                    ) : (
                      <span className={momPct >= 0 ? "text-income" : "text-expense"}>
                        {momPct >= 0 ? "+" : ""}
                        {Math.round(momPct)}%
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );

  const legend =
    mode === "yearly" ? (
      <>
        <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
          <span className="h-2.5 w-2.5 rounded-sm bg-accent" aria-hidden="true" />
          Annual salary
        </span>
        <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
          <span className="h-2.5 w-2.5 rounded-full bg-income" aria-hidden="true" />
          Avg monthly salary
        </span>
      </>
    ) : (
      <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
        <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
        Monthly salary credits ({progression.monthly.length} months)
      </span>
    );

  return (
    <ChartCard
      eyebrow="Career Trajectory"
      title="Salary progression"
      subtitle={subtitle}
      controls={
        <RubberSegment
          options={MODE_OPTIONS}
          value={mode}
          onChange={setMode}
          ariaLabel="Salary granularity"
          size="sm"
        />
      }
      legend={legend}
      table={tableView}
      spotlightColor="var(--color-accent)"
    >
      {/* Milestone highlights strip */}
      <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface-muted/35 px-3.5 py-2.5">
          <p className="font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            First → Latest Avg / Mo
          </p>
          <p className="tnum mt-1 text-sm font-semibold text-foreground">
            {fmtCompact(progression.firstYearAvgMonthlyMinor)}{" "}
            <span className="text-foreground-muted">→</span>{" "}
            <span className="text-income">{fmtCompact(progression.latestYearAvgMonthlyMinor)}</span>
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface-muted/35 px-3.5 py-2.5">
          <p className="font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            Peak Salary Month
          </p>
          <p className="tnum mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            {progression.peakMonth !== null ? (
              <>
                <span>{fmtCompact(progression.peakMonth.amountMinor)}</span>
                <span className="font-mono text-2xs font-normal text-foreground-muted">
                  ({formatMonthLabel(progression.peakMonth.month)})
                </span>
              </>
            ) : (
              "—"
            )}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface-muted/35 px-3.5 py-2.5">
          <p className="font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            Growth Multiplier
          </p>
          <p className="tnum mt-1 flex items-center gap-1 text-sm font-semibold text-accent">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            {progression.growthMultiple !== null ? `${progression.growthMultiple}×` : "—"}
            {latestYear?.yoyGrowthPct !== null && latestYear?.yoyGrowthPct !== undefined ? (
              <span className="ml-1 inline-flex items-center font-mono text-2xs font-medium text-income">
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                {latestYear.yoyGrowthPct >= 0 ? "+" : ""}
                {Math.round(latestYear.yoyGrowthPct)}% YoY
              </span>
            ) : null}
          </p>
        </div>
      </div>

      {/* Interactive Recharts graph */}
      <div className="relative min-h-[280px] w-full flex-1">
        <div className="absolute inset-0">
          {mode === "yearly" ? (
            <ResponsiveContainer
              width="100%"
              height="100%"
              minHeight={280}
              initialDimension={{ width: 720, height: 280 }}
            >
              <ComposedChart
                data={progression.yearly}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="salary-bar-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0.3} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--color-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="year"
                  tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="annual"
                  width={64}
                  tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                  tickFormatter={(v: number) => formatChartAxisMinor(v, privacyMode)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="monthly"
                  orientation="right"
                  width={60}
                  tick={{ fill: "var(--color-income)", fontSize: 11 }}
                  tickFormatter={(v: number) => formatChartAxisMinor(v, privacyMode)}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip formatValue={formatMinor} />} />
                <Bar
                  yAxisId="annual"
                  dataKey="totalMinor"
                  name="Annual Salary"
                  fill="url(#salary-bar-grad)"
                  radius={[8, 8, 2, 2]}
                  maxBarSize={48}
                />
                <Line
                  yAxisId="monthly"
                  type="monotone"
                  dataKey="avgMonthlyMinor"
                  name="Avg Monthly"
                  stroke="var(--color-income)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "var(--color-income)", strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: "var(--color-income)" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer
              width="100%"
              height="100%"
              minHeight={280}
              initialDimension={{ width: 720, height: 280 }}
            >
              <ComposedChart
                data={progression.monthly.map((m) => ({
                  ...m,
                  label: formatMonthLabel(m.month)
                }))}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="salary-monthly-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--color-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                  interval="preserveStartEnd"
                  minTickGap={32}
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
                <Area
                  type="monotone"
                  dataKey="amountMinor"
                  name="Monthly Salary"
                  stroke="var(--color-accent)"
                  strokeWidth={2.25}
                  fill="url(#salary-monthly-grad)"
                  dot={false}
                  activeDot={{ r: 4, fill: "var(--color-accent)" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </ChartCard>
  );
}
