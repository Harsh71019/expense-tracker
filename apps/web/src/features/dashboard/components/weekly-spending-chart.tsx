"use client";

import { formatSignedCompactMinor, type WeeklySpendingBucket } from "@treasury-ops/shared";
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

const dayFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short"
});

function bucketLabel(bucket: WeeklySpendingBucket): string {
  return `${dayFormatter.format(bucket.startAt)}–${dayFormatter.format(bucket.endAt)}`;
}

function formatAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function WeeklySpendingChart({
  buckets,
  privacyMode
}: Readonly<{
  buckets: readonly WeeklySpendingBucket[];
  privacyMode: boolean;
}>): ReactNode {
  const gradientId = useId();

  if (buckets.length === 0) {
    return <p className="py-14 text-center text-sm text-foreground-muted">No spending yet.</p>;
  }

  const data = buckets.map((bucket) => ({
    label: bucketLabel(bucket),
    amountMinor: bucket.amountMinor
  }));

  return (
    <div
      role="img"
      aria-label="Weekly spending for the current month"
      className="h-[192px] w-full min-w-0"
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 192 }}
      >
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-expense)" stopOpacity={0.32} />
              <stop offset="100%" stopColor="var(--color-expense)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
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
            width={52}
            tickFormatter={(v: number) => formatAxisTick(v, privacyMode)}
            tick={{
              fill: "var(--color-foreground-muted)",
              fontSize: 11,
              fontFamily: "var(--font-mono)"
            }}
          />
          <Tooltip
            cursor={{ stroke: "var(--color-line-strong)", strokeWidth: 1, strokeDasharray: "3 3" }}
            content={<ChartTooltip />}
          />
          <Area
            type="monotone"
            dataKey="amountMinor"
            name="Spend"
            stroke="var(--color-expense)"
            strokeWidth={2.5}
            fill={`url(#${gradientId})`}
            dot={{
              r: 4,
              fill: "var(--color-surface-elevated)",
              stroke: "var(--color-expense)",
              strokeWidth: 2.5
            }}
            activeDot={{
              r: 6,
              fill: "var(--color-expense)",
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
