"use client";

import { formatMinor, formatSignedCompactMinor, type MonthlyPace } from "@treasury-ops/shared";
import type { ReactNode } from "react";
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

import { ChartCard, ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type MonthlyPacePanelProps = Readonly<{
  pace: MonthlyPace;
}>;

export function MonthlyPacePanel({ pace }: MonthlyPacePanelProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const delta = pace.paceDeltaPct !== null ? Math.round(pace.paceDeltaPct) : null;
  const paceSummary =
    delta === null
      ? `Cumulative spend through day ${pace.daysElapsed}`
      : delta > 0
        ? `Running +${delta}% hotter than ${pace.previousPeriod} at day ${pace.daysElapsed}`
        : delta < 0
          ? `Running ${Math.abs(delta)}% leaner than ${pace.previousPeriod} at day ${pace.daysElapsed}`
          : `Right on pace with ${pace.previousPeriod} at day ${pace.daysElapsed}`;

  const chartData = pace.points.map((pt) => ({
    label: `Day ${pt.day}`,
    day: pt.day,
    currentMinor: pt.cumulativeMinor,
    previousMinor: pt.previousCumulativeMinor
  }));

  const legend = (
    <>
      <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
        <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
        {pace.period} (
        <strong className="tnum font-mono text-foreground">
          {privacyMode ? "₹ ••••" : formatSignedCompactMinor(pace.currentTotalMinor)}
        </strong>
        )
      </span>
      <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
        <span
          className="h-0.5 w-3.5 border-t-2 border-dashed border-foreground-muted"
          aria-hidden="true"
        />
        {pace.previousPeriod} (
        <strong className="tnum font-mono text-foreground">
          {privacyMode ? "₹ ••••" : formatSignedCompactMinor(pace.previousTotalMinor)}
        </strong>
        )
      </span>
    </>
  );

  return (
    <ChartCard
      eyebrow="Spending Velocity"
      title="Monthly burn pace"
      subtitle={paceSummary}
      legend={legend}
      spotlightColor="var(--color-chart-1)"
      className="h-full"
    >
      <div className="relative min-h-[260px] w-full flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minHeight={260}
            initialDimension={{ width: 640, height: 260 }}
          >
            <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id="pace-current-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                tickFormatter={(day: number) => (day === 1 || day % 5 === 0 ? `${day}` : "")}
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
              <Tooltip
                content={<ChartTooltip formatValue={formatMinor} />}
                labelFormatter={(day) => `Day ${String(day)}`}
              />
              <Line
                type="monotone"
                dataKey="previousMinor"
                name={pace.previousPeriod}
                stroke="var(--color-foreground-muted)"
                strokeWidth={1.75}
                strokeDasharray="5 5"
                dot={false}
                connectNulls
              />
              <Area
                type="monotone"
                dataKey="currentMinor"
                name={pace.period}
                stroke="var(--color-accent)"
                strokeWidth={2.5}
                fill="url(#pace-current-grad)"
                dot={false}
                activeDot={{ r: 4, fill: "var(--color-accent)" }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </ChartCard>
  );
}
