"use client";

import { formatSignedCompactMinor, type TransactionOverview } from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { RubberSegment, SpotlightCard } from "@/components/bits";
import { ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { IconGlyph } from "@/features/categories";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const ANALYTICS_MODES = [
  { value: "cashflow", label: "In vs Out" },
  { value: "categories", label: "Top Categories" }
] as const;

type AnalyticsMode = (typeof ANALYTICS_MODES)[number]["value"];

type TransactionsAnalyticsPanelProps = Readonly<{
  overview: TransactionOverview | null;
  onSelectCategory: (categoryId: string) => void;
}>;

export function TransactionsAnalyticsPanel({
  overview,
  onSelectCategory
}: TransactionsAnalyticsPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<AnalyticsMode>("cashflow");

  if (overview === null) return null;

  const hasFlow = overview.cashflowSeries.some(
    (point) => point.inflowMinor > 0 || point.outflowMinor > 0
  );
  const hasCategories = overview.topCategories.length > 0;
  if (!hasFlow && !hasCategories) return null;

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
            Ledger Pulse · {rangeTitle}
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {mode === "cashflow"
              ? "Inflow vs outflow cadence"
              : "Top spending categories (click to filter)"}
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            {mode === "cashflow"
              ? "Posted income and ordinary expenses over time, excluding internal transfers."
              : "Leading expense categories ranked by total outflow in this window."}
          </p>
        </div>

        <RubberSegment
          options={ANALYTICS_MODES}
          value={mode}
          onChange={setMode}
          ariaLabel="Transactions analytics view"
          size="sm"
        />
      </div>

      {mode === "cashflow" ? (
        <div className="mt-5 h-[210px] w-full">
          {privacyMode ? (
            <div className="grid h-full place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30">
              <p className="font-mono text-xs text-foreground-muted">
                Chart hidden while privacy mode is enabled
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...overview.cashflowSeries]}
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
                  dataKey="inflowMinor"
                  name="Inflow"
                  fill="var(--color-income)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="outflowMinor"
                  name="Outflow"
                  fill="var(--color-expense)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      ) : (
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {overview.topCategories.length === 0 ? (
            <p className="col-span-full py-6 text-center text-xs text-foreground-muted">
              No categorized expenses recorded in this window.
            </p>
          ) : (
            overview.topCategories.map((cat) => {
              const clickable = cat.categoryId !== undefined;
              return (
                <button
                  key={cat.categoryId ?? cat.name}
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (cat.categoryId !== undefined) onSelectCategory(cat.categoryId);
                  }}
                  className="flex flex-col justify-between gap-2.5 rounded-2xl border border-line bg-surface-muted/40 p-3.5 text-left transition-colors hover:border-accent/40 hover:bg-surface-muted/70 disabled:cursor-default"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      aria-hidden="true"
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-xl border border-line bg-panel text-xs"
                      style={cat.color === undefined ? undefined : { color: cat.color }}
                    >
                      <IconGlyph value={cat.icon ?? "●"} size={14} />
                    </span>
                    <span className="tnum rounded-full bg-panel px-2 py-0.5 font-mono text-2xs font-semibold text-foreground-muted">
                      {cat.sharePct}%
                    </span>
                  </div>
                  <div>
                    <p className="truncate text-xs font-semibold text-foreground">{cat.name}</p>
                    <p className="tnum mt-0.5 font-mono text-sm font-bold text-foreground">
                      {privacyMode ? "₹ ••••" : formatSignedCompactMinor(cat.amountMinor)}
                    </p>
                    <p className="mt-0.5 text-2xs text-foreground-muted">
                      {cat.transactionCount} {cat.transactionCount === 1 ? "entry" : "entries"}
                    </p>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-panel">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, Math.min(100, cat.sharePct))}%`,
                        backgroundColor: cat.color ?? "var(--color-accent)"
                      }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </SpotlightCard>
  );
}
