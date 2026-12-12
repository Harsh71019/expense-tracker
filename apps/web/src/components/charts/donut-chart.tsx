"use client";

import type { ReactNode } from "react";
import { Cell, Pie, PieChart as RechartsPieChart, ResponsiveContainer, Tooltip } from "recharts";

import { ChartTooltip } from "./chart-tooltip";

export type DonutDatum = Readonly<{
  name: string;
  value: number;
  color: string;
}>;

export type DonutChartProps = Readonly<{
  data: readonly DonutDatum[];
  height?: number;
  ariaLabel: string;
}>;

/**
 * Interactive Recharts donut chart with glassmorphic hover tooltip.
 */
export function DonutChart({ data, height = 220, ariaLabel }: DonutChartProps): ReactNode {
  const positive = data.filter((d) => d.value > 0);
  if (positive.length === 0) {
    return null;
  }

  const mutableData = positive.map((d) => ({ name: d.name, value: d.value, color: d.color }));

  return (
    <div role="img" aria-label={ariaLabel} style={{ height }} className="w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 280, height }}>
        <RechartsPieChart>
          <Pie
            data={mutableData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={positive.length > 1 ? 3 : 0}
            cornerRadius={6}
            stroke="none"
            isAnimationActive={false}
          >
            {mutableData.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </RechartsPieChart>
      </ResponsiveContainer>
    </div>
  );
}
