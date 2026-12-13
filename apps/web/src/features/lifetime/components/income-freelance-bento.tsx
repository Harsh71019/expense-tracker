"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type LifetimeFreelance,
  type LifetimeIncomeStream,
  type LifetimeIncomeStreamKey
} from "@treasury-ops/shared";
import { Coins, Laptop } from "lucide-react";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { SpotlightCard } from "@/components/bits";
import {
  ChartCard,
  ChartTooltip,
  DonutChart,
  formatChartAxisMinor,
  type DonutDatum
} from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const STREAM_COLORS: Record<LifetimeIncomeStreamKey, string> = {
  salary: "var(--color-accent)",
  freelance: "var(--color-warning)",
  refunds: "var(--color-chart-3)",
  gifts: "var(--color-chart-4)",
  passive: "var(--color-income)",
  other: "var(--color-foreground-muted)"
};

function formatDateMonthYear(date: Date | null): string {
  if (date === null) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

export type IncomeFreelanceBentoProps = Readonly<{
  incomeStreams: readonly LifetimeIncomeStream[];
  freelance: LifetimeFreelance;
  passiveMinor: number;
}>;

export function IncomeFreelanceBento({
  incomeStreams,
  freelance,
  passiveMinor
}: IncomeFreelanceBentoProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const donutData: DonutDatum[] = incomeStreams.map((stream) => ({
    name: stream.label,
    value: stream.amountMinor,
    color: STREAM_COLORS[stream.key]
  }));

  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-2">
      {/* Left: Income Sources Mix */}
      <ChartCard
        eyebrow="Earnings Composition"
        title="Where every rupee came from"
        subtitle="Lifetime non-transfer inflows grouped by source."
        spotlightColor="var(--color-chart-3)"
        className="h-full"
      >
        {incomeStreams.length === 0 ? (
          <div className="grid min-h-[200px] place-items-center text-sm text-foreground-muted">
            No income recorded yet
          </div>
        ) : (
          <div className="grid items-center gap-6 sm:grid-cols-[200px_1fr]">
            <DonutChart
              data={donutData}
              height={200}
              ariaLabel="Lifetime income breakdown by source"
            />
            <ul className="flex flex-col gap-3">
              {incomeStreams.map((stream) => (
                <li key={stream.key} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: STREAM_COLORS[stream.key] }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{stream.label}</span>
                    </span>
                    <span className="tnum shrink-0 font-mono text-foreground">
                      {fmtCompact(stream.amountMinor)}{" "}
                      <span className="text-foreground-muted">({Math.round(stream.pct)}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(2, Math.min(100, stream.pct))}%`,
                        backgroundColor: STREAM_COLORS[stream.key]
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ChartCard>

      {/* Right: Freelance & Side Income Spotlight */}
      <SpotlightCard
        spotlightColor="var(--color-warning)"
        spotlightSize={420}
        className="flex h-full flex-col justify-between gap-5 p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="mb-1 font-mono text-2xs font-semibold tracking-[0.14em] text-warning uppercase">
              Side Hustle &amp; Consulting
            </p>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Freelance &amp; business income
            </h2>
            <p className="mt-0.5 text-sm text-foreground-muted">
              {freelance.firstAt !== null && freelance.lastAt !== null
                ? `Active ${formatDateMonthYear(freelance.firstAt)} – ${formatDateMonthYear(freelance.lastAt)}`
                : "Categorize side-project payouts under Freelance / Business Income."}
            </p>
          </div>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-warning/25 bg-warning/10 text-warning">
            <Laptop className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        {/* 3 key freelance KPIs */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-line bg-surface-muted/35 p-3">
            <p className="font-mono text-2xs text-foreground-muted uppercase">Total</p>
            <p className="tnum mt-1 text-base font-bold text-foreground">
              {fmtCompact(freelance.totalMinor)}
            </p>
            <p className="tnum mt-0.5 text-2xs text-foreground-muted">
              {freelance.paymentCount} {freelance.paymentCount === 1 ? "payout" : "payouts"}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface-muted/35 p-3">
            <p className="font-mono text-2xs text-foreground-muted uppercase">Avg Gig</p>
            <p className="tnum mt-1 text-base font-bold text-foreground">
              {fmtCompact(freelance.avgPaymentMinor)}
            </p>
            <p className="mt-0.5 text-2xs text-foreground-muted">per invoice</p>
          </div>

          <div className="rounded-xl border border-line bg-surface-muted/35 p-3">
            <p className="font-mono text-2xs text-foreground-muted uppercase">Biggest</p>
            <p className="tnum mt-1 text-base font-bold text-warning">
              {fmtCompact(freelance.largestPaymentMinor)}
            </p>
            <p className="mt-0.5 text-2xs text-foreground-muted">single credit</p>
          </div>
        </div>

        {/* Freelance by year mini bar chart */}
        {freelance.yearly.length > 0 ? (
          <div className="relative min-h-[140px] w-full flex-1">
            <div className="absolute inset-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minHeight={140}
                initialDimension={{ width: 420, height: 140 }}
              >
                <BarChart
                  data={freelance.yearly.map((y) => ({
                    year: String(y.year),
                    totalMinor: y.totalMinor
                  }))}
                  margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="var(--color-grid)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="year"
                    tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    width={58}
                    tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                    tickFormatter={(v: number) => formatChartAxisMinor(v, privacyMode)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip formatValue={formatMinor} />} />
                  <Bar
                    dataKey="totalMinor"
                    name="Freelance"
                    fill="var(--color-warning)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="grid min-h-[120px] place-items-center rounded-xl border border-dashed border-line text-xs text-foreground-muted">
            No freelance payouts recorded yet
          </div>
        )}

        {/* Passive income callout */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-income/20 bg-income/8 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-foreground">
            <Coins className="h-4 w-4 shrink-0 text-income" aria-hidden="true" />
            <span>Passive dividends &amp; bank interest earned all-time</span>
          </div>
          <span className="tnum shrink-0 font-mono text-sm font-bold text-income">
            {fmtCompact(passiveMinor)}
          </span>
        </div>
      </SpotlightCard>
    </div>
  );
}
