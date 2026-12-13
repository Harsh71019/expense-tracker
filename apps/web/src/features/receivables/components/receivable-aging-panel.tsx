"use client";

import {
  formatSignedCompactMinor,
  type ReceivableAgingBucket,
  type ReceivableCounterpartyBreakdown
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
  { value: "aging", label: "Aging Buckets" },
  { value: "people", label: "By Person" }
] as const;

type AnalyticsMode = (typeof ANALYTICS_MODES)[number]["value"];

const AGING_COLOR: Readonly<Record<ReceivableAgingBucket["bucket"], string>> = {
  lt_30d: "var(--color-income)",
  d30_90: "var(--color-warning)",
  gt_90d: "var(--color-expense)"
};

export function ReceivableAgingPanel({
  agingBuckets,
  byCounterparty
}: Readonly<{
  agingBuckets: readonly ReceivableAgingBucket[];
  byCounterparty: readonly ReceivableCounterpartyBreakdown[];
}>): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<AnalyticsMode>("aging");

  const hasAging = agingBuckets.some((bucket) => bucket.outstandingMinor > 0);
  const hasPeople = byCounterparty.length > 0;
  if (!hasAging && !hasPeople) return null;

  const agingChartData = agingBuckets.map((bucket) => ({
    label: bucket.label,
    outstandingMinor: bucket.outstandingMinor,
    color: AGING_COLOR[bucket.bucket]
  }));

  const peopleChartData = byCounterparty.slice(0, 7).map((person) => ({
    name:
      person.counterpartyName.length > 14
        ? `${person.counterpartyName.slice(0, 13)}…`
        : person.counterpartyName,
    outstandingMinor: person.outstandingMinor,
    repaidMinor: person.confirmedRepaidMinor
  }));

  return (
    <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={480} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            {mode === "aging" ? "Outstanding Aging" : "Counterparty Exposure"}
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {mode === "aging"
              ? "Active receivables by age since lending"
              : "Outstanding vs recovered by person"}
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            {mode === "aging"
              ? "Distribution across <30d, 30–90d, and 90+ days open."
              : "Comparison of remaining receivable balances and confirmed repayments per counterparty."}
          </p>
        </div>

        <RubberSegment
          options={ANALYTICS_MODES}
          value={mode}
          onChange={setMode}
          ariaLabel="Receivables analytics view"
          size="sm"
        />
      </div>

      {mode === "aging" ? (
        <div className="mt-5 grid items-center gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="h-[200px] w-full">
            {privacyMode ? (
              <div className="grid h-full place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30">
                <p className="font-mono text-xs text-foreground-muted">
                  Chart hidden while privacy mode is enabled
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agingChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-grid)"
                    vertical={false}
                  />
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
                    content={
                      <ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />
                    }
                  />
                  <Bar
                    dataKey="outstandingMinor"
                    name="Outstanding"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  >
                    {agingChartData.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="space-y-2.5">
            {agingBuckets.map((bucket) => (
              <div
                key={bucket.bucket}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/35 px-4 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: AGING_COLOR[bucket.bucket] }}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold text-foreground">{bucket.label}</p>
                    <p className="text-2xs text-foreground-muted">
                      {bucket.count} {bucket.count === 1 ? "loan" : "loans"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="tnum font-mono text-sm font-bold text-foreground">
                    {privacyMode ? "₹ ••••" : formatSignedCompactMinor(bucket.outstandingMinor)}
                  </p>
                  <p className="tnum font-mono text-2xs text-foreground-muted">
                    {bucket.sharePct}% of owed
                  </p>
                </div>
              </div>
            ))}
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
              <BarChart data={peopleChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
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
                  content={
                    <ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />
                  }
                />
                <Bar
                  dataKey="repaidMinor"
                  name="Recovered"
                  stackId="person"
                  fill="var(--color-income)"
                  maxBarSize={36}
                />
                <Bar
                  dataKey="outstandingMinor"
                  name="Outstanding"
                  stackId="person"
                  fill="var(--color-warning)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </SpotlightCard>
  );
}
