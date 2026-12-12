"use client";

import { formatSignedCompactMinor, type CashflowBucket } from "@treasury-ops/shared";
import { useId } from "react";
import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { ChartTooltip } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type CashFlowChartProps = Readonly<{ buckets: readonly CashflowBucket[] }>;

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function CashFlowChart({ buckets }: CashFlowChartProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const incomeGradId = useId();
  const expenseGradId = useId();

  if (buckets.length === 0) {
    return (
      <p className="py-14 text-center text-sm text-foreground-muted">No cash flow data yet.</p>
    );
  }

  const data = buckets.map((bucket) => ({
    label: bucket.label,
    incomeMinor: bucket.incomeMinor,
    expenseMinor: bucket.expenseMinor
  }));

  return (
    <div
      role="img"
      aria-label="Income versus spending over time"
      className="h-[248px] w-full min-w-0"
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 248 }}
      >
        <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={incomeGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-income)" stopOpacity={0.32} />
              <stop offset="100%" stopColor="var(--color-income)" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id={expenseGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-expense)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--color-expense)" stopOpacity={0.01} />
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
            width={56}
            tickFormatter={(v: number) => formatYAxisTick(v, privacyMode)}
            tick={{
              fill: "var(--color-foreground-muted)",
              fontSize: 11,
              fontFamily: "var(--font-mono)"
            }}
          />
          <Tooltip
            cursor={{ stroke: "var(--color-line-strong)", strokeWidth: 1, strokeDasharray: "3 3" }}
            content={<ChartTooltip showNetDelta={true} />}
          />
          <Area
            type="monotone"
            dataKey="expenseMinor"
            name="Spending"
            stroke="var(--color-expense)"
            strokeWidth={2.25}
            fill={`url(#${expenseGradId})`}
            dot={{
              r: 3,
              fill: "var(--color-surface-elevated)",
              stroke: "var(--color-expense)",
              strokeWidth: 2
            }}
            activeDot={{
              r: 5,
              fill: "var(--color-expense)",
              stroke: "var(--color-surface-elevated)",
              strokeWidth: 2
            }}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="incomeMinor"
            name="Income"
            stroke="var(--color-income)"
            strokeWidth={2.25}
            fill={`url(#${incomeGradId})`}
            dot={{
              r: 3,
              fill: "var(--color-surface-elevated)",
              stroke: "var(--color-income)",
              strokeWidth: 2
            }}
            activeDot={{
              r: 5,
              fill: "var(--color-income)",
              stroke: "var(--color-surface-elevated)",
              strokeWidth: 2
            }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
