"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type SpendingWarningsOverview
} from "@treasury-ops/shared";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { CountUp, SpotlightCard } from "@/components/bits";
import { ChartCard, ChartTooltip } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  timeZone: "Asia/Kolkata"
});

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function WarningsKpiStrip({
  overview
}: Readonly<{ overview: SpendingWarningsOverview }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const { summary } = overview;

  const tableView = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th className="py-2 pr-4 font-semibold">Category</th>
            <th className="py-2 px-3 text-right font-semibold">Baseline Median</th>
            <th className="py-2 px-3 text-right font-semibold">Current 30d</th>
            <th className="py-2 pl-3 text-right font-semibold">Spike</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line font-mono">
          {overview.categorySpikes.map((spike) => (
            <tr key={spike.categoryName} className="hover:bg-surface-muted/40">
              <td className="py-2 pr-4 font-medium text-foreground">{spike.categoryName}</td>
              <td className="tnum py-2 px-3 text-right text-foreground-muted">
                {privacyMode ? "••••" : formatMinor(spike.baselineMedianMinor)}
              </td>
              <td className="tnum py-2 px-3 text-right text-foreground">
                {privacyMode ? "••••" : formatMinor(spike.currentMinor)}
              </td>
              <td className="tnum py-2 pl-3 text-right font-semibold text-expense">
                +{privacyMode ? "••••" : formatSignedCompactMinor(spike.deltaMinor)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-4">
      <section
        aria-label="Spending warning summary metrics"
        className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <SpotlightCard
          spotlightColor={
            summary.highSeverityCount > 0 ? "var(--color-expense)" : "var(--color-accent)"
          }
          className="p-5"
        >
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Active Alerts
          </p>
          <p className="tnum mt-2 font-mono text-2xl font-bold text-foreground">
            <CountUp value={summary.activeCount} />
          </p>
          <p className="mt-1.5 text-xs text-foreground-muted">
            {summary.highSeverityCount} high · {summary.attentionSeverityCount} attention
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-income)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Est. Savings Potential
          </p>
          <p className="tnum mt-2 font-mono text-2xl font-bold text-income">
            {privacyMode ? (
              "₹ ••••••"
            ) : (
              <CountUp
                value={summary.estimatedMonthlySavingsMinor / 100}
                format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
              />
            )}
          </p>
          <p className="mt-1.5 text-xs text-foreground-muted">If spikes revert to median</p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-warning)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Top Affected Category
          </p>
          <p className="mt-2 truncate font-mono text-lg font-bold text-foreground">
            {summary.topAffectedCategoryName ?? "None"}
          </p>
          <p className="mt-1.5 text-xs text-foreground-muted">
            {overview.byKind.category_spend_spike} category spike
            {overview.byKind.category_spend_spike === 1 ? "" : "s"} active
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Last Scan Status
          </p>
          <p className="mt-2 font-mono text-lg font-bold capitalize text-foreground">
            {summary.status}
          </p>
          <p className="tnum mt-1.5 text-xs text-foreground-muted">
            {summary.lastAnalyzedAt !== null
              ? `Updated ${dateFmt.format(summary.lastAnalyzedAt)}`
              : "Awaiting baseline"}
          </p>
        </SpotlightCard>
      </section>

      {overview.categorySpikes.length > 0 ? (
        <ChartCard
          eyebrow="Category anomalies"
          title="Category spend vs 6-month baseline"
          subtitle="Categories exceeding rolling median spending"
          spotlightColor="var(--color-expense)"
          table={tableView}
        >
          <div
            role="img"
            aria-label="Category spend versus baseline chart"
            className="h-[220px] w-full min-w-0"
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 640, height: 220 }}
            >
              <BarChart
                data={[...overview.categorySpikes]}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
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
                  dataKey="baselineMedianMinor"
                  name="Baseline Median"
                  fill="var(--color-surface-muted)"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="currentMinor"
                  name="Current"
                  fill="var(--color-expense)"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      ) : null}
    </div>
  );
}
