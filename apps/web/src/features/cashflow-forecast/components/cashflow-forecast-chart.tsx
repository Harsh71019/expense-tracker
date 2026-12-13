"use client";

import { formatMinor, formatSignedCompactMinor } from "@treasury-ops/shared";
import { useId } from "react";
import type { ReactNode } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { ChartCard, ChartTooltip } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

export type ForecastTrajectoryPoint = Readonly<{
  label: string;
  pointMinor: number;
  lowerMinor: number;
  upperMinor: number;
}>;

type CashflowForecastChartProps = Readonly<{
  points: readonly ForecastTrajectoryPoint[];
}>;

function formatSignedMinor(minor: number): string {
  const rounded = Math.round(minor);
  if (rounded === 0) return formatMinor(0);
  return `${rounded < 0 ? "−" : ""}${formatMinor(Math.abs(rounded))}`;
}

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function CashflowForecastChart({ points }: CashflowForecastChartProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const upperGradId = useId();
  const lowerGradId = useId();

  if (points.length === 0) {
    return null;
  }

  const mutableData = points.map((point) => ({
    label: point.label,
    upperMinor: point.upperMinor,
    pointMinor: point.pointMinor,
    lowerMinor: point.lowerMinor
  }));

  const hasNegative = points.some(
    (point) => point.lowerMinor < 0 || point.pointMinor < 0 || point.upperMinor < 0
  );

  const tableView = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th className="py-2 pr-4 font-semibold">Horizon</th>
            <th className="py-2 px-3 text-right font-semibold">Lower bound</th>
            <th className="py-2 px-3 text-right font-semibold">Point estimate</th>
            <th className="py-2 pl-3 text-right font-semibold">Upper bound</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {points.map((point) => (
            <tr key={point.label} className="transition-colors hover:bg-surface-muted/40">
              <td className="py-2.5 pr-4 font-mono font-medium text-foreground">{point.label}</td>
              <td
                className={`tnum py-2.5 px-3 text-right font-mono ${
                  point.lowerMinor < 0 ? "text-expense" : "text-foreground-muted"
                }`}
              >
                {privacyMode ? "₹ ••••••" : formatSignedMinor(point.lowerMinor)}
              </td>
              <td
                className={`tnum py-2.5 px-3 text-right font-mono font-semibold ${
                  point.pointMinor < 0 ? "text-expense" : "text-foreground"
                }`}
              >
                {privacyMode ? "₹ ••••••" : formatSignedMinor(point.pointMinor)}
              </td>
              <td className="tnum py-2.5 pl-3 text-right font-mono text-income">
                {privacyMode ? "₹ ••••••" : formatSignedMinor(point.upperMinor)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <ChartCard
      eyebrow="Horizon trajectory"
      title="Projection envelope"
      subtitle="Liquid cash today through calibrated historical bounds"
      spotlightColor="var(--color-chart-1)"
      legend={
        <>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-2 rounded-full bg-chart-1" aria-hidden="true" />
            Point estimate
          </span>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-2 rounded-full bg-income" aria-hidden="true" />
            Upper range
          </span>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
            Lower range
          </span>
        </>
      }
      table={tableView}
    >
      <div
        role="img"
        aria-label="Projected cash-flow balance and historical range"
        className="h-[248px] w-full min-w-0"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 640, height: 248 }}
        >
          <ComposedChart data={mutableData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={upperGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-income)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--color-income)" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={lowerGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-warning)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--color-warning)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              tick={{
                fill: "var(--color-foreground-muted)",
                fontSize: 11,
                fontFamily: "var(--font-mono)"
              }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={60}
              tickFormatter={(value: number) => formatYAxisTick(value, privacyMode)}
              tick={{
                fill: "var(--color-foreground-muted)",
                fontSize: 11,
                fontFamily: "var(--font-mono)"
              }}
            />
            {hasNegative ? (
              <ReferenceLine y={0} stroke="var(--color-line-strong)" strokeDasharray="4 4" />
            ) : null}
            <Tooltip
              cursor={{
                stroke: "var(--color-line-strong)",
                strokeWidth: 1,
                strokeDasharray: "3 3"
              }}
              content={<ChartTooltip formatValue={formatSignedMinor} />}
            />
            <Area
              type="monotone"
              dataKey="upperMinor"
              name="Upper range"
              stroke="var(--color-income)"
              strokeWidth={1.75}
              strokeDasharray="4 4"
              fill={`url(#${upperGradId})`}
              dot={{
                r: 3,
                fill: "var(--color-surface-elevated)",
                stroke: "var(--color-income)",
                strokeWidth: 1.5
              }}
              activeDot={{
                r: 5,
                fill: "var(--color-income)",
                stroke: "var(--color-surface-elevated)",
                strokeWidth: 2
              }}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="lowerMinor"
              name="Lower range"
              stroke="var(--color-warning)"
              strokeWidth={1.75}
              strokeDasharray="4 4"
              fill={`url(#${lowerGradId})`}
              dot={{
                r: 3,
                fill: "var(--color-surface-elevated)",
                stroke: "var(--color-warning)",
                strokeWidth: 1.5
              }}
              activeDot={{
                r: 5,
                fill: "var(--color-warning)",
                stroke: "var(--color-surface-elevated)",
                strokeWidth: 2
              }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="pointMinor"
              name="Point estimate"
              stroke="var(--color-chart-1)"
              strokeWidth={2.5}
              dot={{
                r: 4,
                fill: "var(--color-surface-elevated)",
                stroke: "var(--color-chart-1)",
                strokeWidth: 2
              }}
              activeDot={{
                r: 6,
                fill: "var(--color-chart-1)",
                stroke: "var(--color-surface-elevated)",
                strokeWidth: 2
              }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
