"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type AccountBalancePoint
} from "@treasury-ops/shared";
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

function formatSignedMinor(minor: number): string {
  const rounded = Math.round(minor);
  return rounded < 0 ? `-${formatMinor(Math.abs(rounded))}` : formatMinor(rounded);
}

function periodLabel(period: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Kolkata"
  }).format(new Date(`${period}T00:00:00+05:30`));
}

export function AccountBalanceChart({
  points
}: Readonly<{ points: readonly AccountBalancePoint[] }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const gradId = useId();

  if (points.length === 0) {
    return (
      <p className="py-16 text-center text-sm text-foreground-muted">No balance history yet.</p>
    );
  }

  const first = points[0];
  const last = points.at(-1);
  const data = points.map((point) => ({
    period: periodLabel(point.period),
    rawPeriod: point.period,
    balanceMinor: point.balanceMinor
  }));

  return (
    <div>
      <div
        role="img"
        aria-label={`Running account balance from ${first?.period ?? "start"} to ${last?.period ?? "end"}`}
        className="h-[240px] w-full min-w-0"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 640, height: 240 }}
        >
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.32} />
                <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
            <XAxis
              dataKey="period"
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              minTickGap={24}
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
              tickFormatter={(v: number) =>
                privacyMode ? "₹••••" : formatSignedCompactMinor(Math.round(v))
              }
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
              content={<ChartTooltip formatValue={formatSignedMinor} />}
            />
            <Area
              type="monotone"
              dataKey="balanceMinor"
              name="Balance"
              stroke="var(--color-chart-1)"
              strokeWidth={2.5}
              fill={`url(#${gradId})`}
              dot={false}
              activeDot={{
                r: 5,
                fill: "var(--color-chart-1)",
                stroke: "var(--color-surface-elevated)",
                strokeWidth: 2
              }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <table className="sr-only">
        <caption>Running account balance by period</caption>
        <thead>
          <tr>
            <th>Period</th>
            <th>Balance</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.period}>
              <td>{point.period}</td>
              <td>{privacyMode ? "Hidden" : formatSignedMinor(point.balanceMinor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
