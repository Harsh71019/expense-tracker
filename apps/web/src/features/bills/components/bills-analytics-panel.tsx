"use client";

import {
  formatSignedCompactMinor,
  type BillCardOverviewItem,
  type BillMonthlyTrendPoint
} from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { RubberSegment, SpotlightCard } from "@/components/bits";
import { ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const ANALYTICS_MODES = [
  { value: "trend", label: "6M Trend" },
  { value: "cards", label: "By Card" }
] as const;

type AnalyticsMode = (typeof ANALYTICS_MODES)[number]["value"];

type BillsAnalyticsPanelProps = Readonly<{
  monthlyTrend: readonly BillMonthlyTrendPoint[];
  cards: readonly BillCardOverviewItem[];
}>;

export function BillsAnalyticsPanel({ monthlyTrend, cards }: BillsAnalyticsPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<AnalyticsMode>("trend");

  const hasTrend = monthlyTrend.some((point) => point.billedMinor > 0);
  const hasCards = cards.some((card) => card.debtMinor > 0 || card.unpaidBillsMinor > 0);
  if (!hasTrend && !hasCards) return null;

  const cardData = cards.slice(0, 8).map((card) => ({
    name: card.accountName.length > 14 ? `${card.accountName.slice(0, 13)}…` : card.accountName,
    unpaidMinor: card.unpaidBillsMinor,
    unbilledMinor: card.unbilledMinor
  }));

  return (
    <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={480} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            {mode === "trend" ? "6-Month Billing Cycle" : "Card Balance Split"}
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {mode === "trend"
              ? "Statement billed, paid & remaining trend"
              : "Billed dues vs unbilled cycle spend"}
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            {mode === "trend"
              ? "Six-month statement settlement history grouped by due month in IST."
              : "Comparison of statement dues waiting for payment vs current unbilled cycle activity."}
          </p>
        </div>

        <RubberSegment
          options={ANALYTICS_MODES}
          value={mode}
          onChange={setMode}
          ariaLabel="Bills analytics view"
          size="sm"
        />
      </div>

      <div className="mt-5 h-[220px] w-full">
        {privacyMode ? (
          <div className="grid h-full place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30">
            <p className="font-mono text-xs text-foreground-muted">
              Chart hidden while privacy mode is enabled
            </p>
          </div>
        ) : mode === "trend" ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[...monthlyTrend]} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-grid)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={{ stroke: "var(--color-axis)" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(value: number) => formatChartAxisMinor(value, privacyMode)}
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ fill: "var(--color-surface-muted)", opacity: 0.35 }}
                content={<ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />}
              />
              <Bar
                dataKey="paidMinor"
                name="Paid"
                stackId="bills"
                fill="var(--color-income)"
                radius={[0, 0, 0, 0]}
                maxBarSize={36}
              />
              <Bar
                dataKey="remainingMinor"
                name="Remaining"
                stackId="bills"
                fill="var(--color-warning)"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cardData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-grid)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={{ stroke: "var(--color-axis)" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(value: number) => formatChartAxisMinor(value, privacyMode)}
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ fill: "var(--color-surface-muted)", opacity: 0.35 }}
                content={<ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />}
              />
              <Bar
                dataKey="unpaidMinor"
                name="Billed Due"
                stackId="card"
                fill="var(--color-warning)"
                maxBarSize={36}
              />
              <Bar
                dataKey="unbilledMinor"
                name="Unbilled Cycle"
                stackId="card"
                fill="var(--color-chart-1)"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </SpotlightCard>
  );
}
