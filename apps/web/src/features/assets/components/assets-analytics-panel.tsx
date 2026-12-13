"use client";

import { formatMinor, formatSignedCompactMinor, type AssetsOverview } from "@treasury-ops/shared";
import { useId, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { SpotlightCard } from "@/components/bits";
import { ChartCard, ChartTooltip, DonutChart, type DonutDatum } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { ASSET_KIND_COLOR, ASSET_KIND_FULL_LABEL } from "../model/asset-visuals";

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function AssetsAnalyticsPanel({
  overview
}: Readonly<{ overview: AssetsOverview }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const netWorthGradientId = useId();
  const assetsGradientId = useId();

  const positiveKinds = overview.byKind.filter((k) => k.currentValueMinor > 0);
  const donutData: readonly DonutDatum[] = positiveKinds.map((entry) => ({
    name: ASSET_KIND_FULL_LABEL[entry.kind],
    value: entry.currentValueMinor,
    color: ASSET_KIND_COLOR[entry.kind]
  }));

  const historyTable = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th className="py-2 pr-4 font-semibold">Date</th>
            <th className="py-2 px-3 text-right font-semibold">Invested Cost</th>
            <th className="py-2 px-3 text-right font-semibold">Asset Value</th>
            <th className="py-2 pl-3 text-right font-semibold">Net Worth</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line font-mono">
          {overview.history.map((point) => (
            <tr key={point.date} className="hover:bg-surface-muted/40">
              <td className="py-2 pr-4 font-medium text-foreground">{point.date}</td>
              <td className="tnum py-2 px-3 text-right text-foreground-muted">
                {privacyMode ? "••••" : formatMinor(point.investedCostMinor)}
              </td>
              <td className="tnum py-2 px-3 text-right text-foreground">
                {privacyMode ? "••••" : formatSignedCompactMinor(point.assetsMinor)}
              </td>
              <td className="tnum py-2 pl-3 text-right font-semibold text-foreground">
                {privacyMode ? "••••" : formatSignedCompactMinor(point.netWorthMinor)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <ChartCard
          eyebrow="Portfolio trajectory"
          title="Net worth vs invested cost"
          subtitle={`Historical progression over the selected ${overview.range.toUpperCase()} window`}
          spotlightColor="var(--color-accent)"
          table={historyTable}
        >
          {overview.history.length > 0 ? (
            <div
              role="img"
              aria-label="Net worth and asset value progression chart"
              className="h-[250px] w-full min-w-0"
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 640, height: 250 }}
              >
                <AreaChart
                  data={[...overview.history]}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id={netWorthGradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id={assetsGradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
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
                    width={58}
                    tickFormatter={(v: number) => formatYAxisTick(v, privacyMode)}
                    tick={{
                      fill: "var(--color-foreground-muted)",
                      fontSize: 11,
                      fontFamily: "var(--font-mono)"
                    }}
                  />
                  <Tooltip
                    cursor={{
                      stroke: "var(--color-line-strong)",
                      strokeWidth: 1,
                      strokeDasharray: "3 3"
                    }}
                    content={<ChartTooltip />}
                  />
                  <Area
                    type="monotone"
                    dataKey="netWorthMinor"
                    name="Net worth"
                    stroke="var(--color-chart-1)"
                    strokeWidth={2}
                    fill={`url(#${netWorthGradientId})`}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="assetsMinor"
                    name="Assets"
                    stroke="var(--color-accent)"
                    strokeWidth={2.5}
                    fill={`url(#${assetsGradientId})`}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="investedCostMinor"
                    name="Cost basis"
                    stroke="var(--color-foreground-muted)"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    fill="none"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-foreground-muted">
              No valuation checkpoints in this window.
            </p>
          )}
        </ChartCard>
      </div>

      <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-6 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.2px] text-foreground-muted uppercase">
              Class breakdown
            </p>
            <h2 className="mt-1 text-base font-bold text-foreground">
              Allocation &amp; unrealized P/L
            </h2>
          </div>
          <Badge variant="info">{overview.byKind.length} kinds</Badge>
        </div>

        {donutData.length > 0 ? (
          <div className="mb-4">
            <DonutChart data={donutData} height={180} ariaLabel="Asset allocation by kind" />
          </div>
        ) : null}

        {overview.byKind.length === 0 ? (
          <p className="py-6 text-center text-xs text-foreground-muted">
            Add your first holding to view class allocation.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {overview.byKind.map((entry) => {
              const positiveGain = entry.unrealizedGainMinor >= 0;
              return (
                <li
                  key={entry.kind}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/40 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: ASSET_KIND_COLOR[entry.kind] }}
                      />
                      <span className="truncate text-xs font-semibold text-foreground">
                        {ASSET_KIND_FULL_LABEL[entry.kind]}
                      </span>
                      <span className="font-mono text-2xs text-foreground-muted">
                        ({entry.count})
                      </span>
                    </div>
                    {entry.kind !== "loan_liability" ? (
                      <p className="tnum mt-0.5 pl-4.5 font-mono text-2xs text-foreground-muted">
                        Cost{" "}
                        {privacyMode ? "••••" : formatSignedCompactMinor(entry.investedCostMinor)}
                        {entry.staleCount > 0 ? ` · ${entry.staleCount} stale` : ""}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="tnum font-mono text-xs font-bold text-foreground">
                      {privacyMode ? "••••" : formatSignedCompactMinor(entry.currentValueMinor)}
                    </p>
                    {entry.kind !== "loan_liability" ? (
                      <p
                        className={`tnum font-mono text-2xs font-semibold ${
                          positiveGain ? "text-income" : "text-expense"
                        }`}
                      >
                        {privacyMode
                          ? "••••"
                          : `${entry.unrealizedGainMinor >= 0 ? "+" : ""}${formatSignedCompactMinor(entry.unrealizedGainMinor)}`}
                        {entry.unrealizedGainPct !== null
                          ? ` (${entry.unrealizedGainPct >= 0 ? "+" : ""}${entry.unrealizedGainPct.toFixed(1)}%)`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SpotlightCard>
    </div>
  );
}
