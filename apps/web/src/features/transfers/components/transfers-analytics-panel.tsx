"use client";

import {
  formatSignedCompactMinor,
  type TransferCategoryBucket,
  type TransfersOverview
} from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { RubberSegment, SpotlightCard } from "@/components/bits";
import { ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const ANALYTICS_MODES = [
  { value: "corridors", label: "Top Corridors" },
  { value: "timeline", label: "Flow Timeline" }
] as const;

type AnalyticsMode = (typeof ANALYTICS_MODES)[number]["value"];

const CATEGORY_COLOR: Readonly<Record<TransferCategoryBucket, string>> = {
  card_repayment: "var(--color-warning)",
  investment: "var(--color-income)",
  savings_sweep: "var(--color-chart-1)"
};

const CATEGORY_LABEL: Readonly<Record<TransferCategoryBucket, string>> = {
  card_repayment: "Card Repayment",
  investment: "Investment",
  savings_sweep: "Savings Sweep"
};

type TransfersAnalyticsPanelProps = Readonly<{
  overview: TransfersOverview | null;
  selectedAccountId: string;
  onSelectAccount: (accountId: string) => void;
}>;

export function TransfersAnalyticsPanel({
  overview,
  selectedAccountId,
  onSelectAccount
}: TransfersAnalyticsPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<AnalyticsMode>("corridors");

  if (overview === null) return null;

  const hasCorridors = overview.corridors.length > 0;
  const hasTimeline = overview.flowSeries.some((point) => point.totalMinor > 0);
  if (!hasCorridors && !hasTimeline) return null;

  const topCorridors = overview.corridors.slice(0, 6);
  const corridorChartData = topCorridors.map((corridor) => {
    const label = `${corridor.fromAccountName} → ${corridor.toAccountName}`;
    return {
      name: label.length > 26 ? `${label.slice(0, 25)}…` : label,
      movedMinor: corridor.movedMinor,
      color: CATEGORY_COLOR[corridor.category]
    };
  });

  const rangeTitle =
    overview.range === "30d"
      ? "Last 30 days"
      : overview.range === "90d"
        ? "Last 90 days"
        : "Last 12 months";

  return (
    <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={480} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            Liquidity Routing · {rangeTitle}
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {mode === "corridors"
              ? "Top account-to-account corridors"
              : "Card repayments, investments & savings sweeps"}
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            {mode === "corridors"
              ? "Highest-volume internal transfer routes ranked by total moved."
              : "Stacked transfer volume over time broken down by destination type."}
          </p>
        </div>

        <RubberSegment
          options={ANALYTICS_MODES}
          value={mode}
          onChange={setMode}
          ariaLabel="Transfers analytics view"
          size="sm"
        />
      </div>

      {mode === "corridors" ? (
        <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="h-[220px] w-full">
            {privacyMode ? (
              <div className="grid h-full place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30">
                <p className="font-mono text-xs text-foreground-muted">
                  Chart hidden while privacy mode is enabled
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={corridorChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke="var(--color-grid)"
                    strokeDasharray="3 3"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                    tickFormatter={(value: number) => formatChartAxisMinor(value, privacyMode)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={158}
                    tick={{ fill: "var(--color-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--color-surface-muted)", opacity: 0.35 }}
                    content={
                      <ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />
                    }
                  />
                  <Bar dataKey="movedMinor" name="Moved" radius={[0, 8, 8, 0]} maxBarSize={24}>
                    {corridorChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="space-y-2">
            {topCorridors.map((corridor) => {
              const isSelected = selectedAccountId === corridor.toAccountId;
              return (
                <button
                  key={`${corridor.fromAccountId}-${corridor.toAccountId}-${corridor.category}`}
                  type="button"
                  onClick={() => onSelectAccount(isSelected ? "" : corridor.toAccountId)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                    isSelected
                      ? "border-accent bg-accent/15"
                      : "border-line bg-surface-muted/35 hover:border-accent/40"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: CATEGORY_COLOR[corridor.category] }}
                        aria-hidden="true"
                      />
                      <p className="truncate text-xs font-semibold text-foreground">
                        {corridor.fromAccountName} → {corridor.toAccountName}
                      </p>
                    </div>
                    <p className="mt-0.5 text-2xs text-foreground-muted">
                      {CATEGORY_LABEL[corridor.category]} · {corridor.transferCount}{" "}
                      {corridor.transferCount === 1 ? "transfer" : "transfers"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tnum font-mono text-xs font-bold text-foreground">
                      {privacyMode ? "₹ ••••" : formatSignedCompactMinor(corridor.movedMinor)}
                    </p>
                    <p className="tnum font-mono text-2xs text-foreground-muted">
                      {corridor.sharePct}%
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-5 h-[220px] w-full">
          {privacyMode ? (
            <div className="grid h-full place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30">
              <p className="font-mono text-xs text-foreground-muted">
                Chart hidden while privacy mode is enabled
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...overview.flowSeries]}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                  axisLine={{ stroke: "var(--color-axis)" }}
                  tickLine={false}
                  minTickGap={24}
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
                  content={
                    <ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />
                  }
                />
                <Bar
                  dataKey="cardRepaymentsMinor"
                  name="Card Repayments"
                  stackId="flow"
                  fill="var(--color-warning)"
                  maxBarSize={24}
                />
                <Bar
                  dataKey="investmentsMinor"
                  name="Investments"
                  stackId="flow"
                  fill="var(--color-income)"
                  maxBarSize={24}
                />
                <Bar
                  dataKey="savingsSweepsMinor"
                  name="Savings Sweeps"
                  stackId="flow"
                  fill="var(--color-chart-1)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </SpotlightCard>
  );
}
