"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type AccountCashflowPoint
} from "@treasury-ops/shared";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ChartTooltip } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

export function AccountCashflowChart({
  points
}: Readonly<{ points: readonly AccountCashflowPoint[] }>): ReactNode {
  const { privacyMode } = usePrivacy();

  if (points.length === 0) {
    return <p className="py-14 text-center text-sm text-foreground-muted">No cash movement yet.</p>;
  }

  const data = points.map((point) => ({
    period: point.period.slice(5),
    fullPeriod: point.period,
    incomeMinor: point.incomeMinor,
    expenseMinor: point.expenseMinor
  }));

  return (
    <div>
      <div className="mb-3 flex items-center gap-4 font-mono text-2xs font-semibold text-foreground-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-income" aria-hidden="true" /> Money in
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-expense" aria-hidden="true" /> Money out
        </span>
      </div>
      <div
        role="img"
        aria-label={`Income and expenses across ${points.length} periods`}
        className="h-[220px] w-full min-w-0"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 640, height: 220 }}
        >
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={3}>
            <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
            <XAxis
              dataKey="period"
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              minTickGap={20}
              tick={{
                fill: "var(--color-foreground-muted)",
                fontSize: 11,
                fontFamily: "var(--font-mono)"
              }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={54}
              tickFormatter={(v: number) =>
                privacyMode ? "•••" : v === 0 ? "₹0" : formatSignedCompactMinor(Math.round(v))
              }
              tick={{
                fill: "var(--color-foreground-muted)",
                fontSize: 11,
                fontFamily: "var(--font-mono)"
              }}
            />
            <Tooltip
              cursor={{
                fill: "color-mix(in srgb, var(--color-accent) 7%, transparent)",
                radius: 6
              }}
              content={<ChartTooltip showNetDelta={true} />}
            />
            <Bar
              dataKey="incomeMinor"
              name="Money in"
              fill="var(--color-income)"
              radius={[5, 5, 2, 2]}
              isAnimationActive={false}
            />
            <Bar
              dataKey="expenseMinor"
              name="Money out"
              fill="var(--color-expense)"
              fillOpacity={0.85}
              radius={[5, 5, 2, 2]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Account money in and money out by period</caption>
        <thead>
          <tr>
            <th>Period</th>
            <th>Money in</th>
            <th>Money out</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.period}>
              <td>{point.period}</td>
              <td>{privacyMode ? "Hidden" : formatMinor(point.incomeMinor)}</td>
              <td>{privacyMode ? "Hidden" : formatMinor(point.expenseMinor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
