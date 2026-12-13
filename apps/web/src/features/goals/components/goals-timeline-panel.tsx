"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type GoalOverviewTimelineItem
} from "@treasury-ops/shared";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ChartCard, ChartTooltip } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function GoalsTimelinePanel({
  timeline
}: Readonly<{ timeline: readonly GoalOverviewTimelineItem[] }>): ReactNode {
  const { privacyMode } = usePrivacy();

  if (timeline.length === 0) return null;

  const data = timeline.slice(0, 10).map((item) => ({
    name: item.name,
    savedMinor: Math.max(0, item.progressMinor),
    remainingMinor: Math.max(0, item.targetMinor - Math.max(0, item.progressMinor)),
    allocatedMonthlyMinor: item.allocatedMonthlyMinor,
    requiredMonthlyMinor: item.requiredMonthlyMinor ?? 0
  }));

  const tableView = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th className="py-2 pr-4 font-semibold">Goal</th>
            <th className="py-2 px-3 text-right font-semibold">Saved</th>
            <th className="py-2 px-3 text-right font-semibold">Target</th>
            <th className="py-2 px-3 text-right font-semibold">Allocated/mo</th>
            <th className="py-2 pl-3 text-right font-semibold">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line font-mono">
          {timeline.map((item) => (
            <tr key={item.goalId} className="hover:bg-surface-muted/40">
              <td className="py-2 pr-4 font-medium text-foreground">{item.name}</td>
              <td className="tnum py-2 px-3 text-right text-income">
                {privacyMode ? "••••" : formatMinor(Math.max(0, item.progressMinor))}
              </td>
              <td className="tnum py-2 px-3 text-right text-foreground-muted">
                {privacyMode ? "••••" : formatMinor(item.targetMinor)}
              </td>
              <td className="tnum py-2 px-3 text-right text-foreground">
                {privacyMode ? "••••" : formatMinor(item.allocatedMonthlyMinor)}
              </td>
              <td className="py-2 pl-3 text-right font-semibold text-foreground">
                {item.statusLabel}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <ChartCard
      eyebrow="Funding progress"
      title="Saved vs remaining by goal"
      subtitle="Priority-ordered funded progress against target corpus"
      spotlightColor="var(--color-income)"
      table={tableView}
    >
      <div
        role="img"
        aria-label="Goals funded progress versus remaining target"
        className="h-[230px] w-full min-w-0"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 640, height: 230 }}
        >
          <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
            <XAxis
              dataKey="name"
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
              dataKey="savedMinor"
              name="Saved"
              stackId="a"
              fill="var(--color-income)"
              radius={[0, 0, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              dataKey="remainingMinor"
              name="Remaining"
              stackId="a"
              fill="var(--color-surface-muted)"
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
