"use client";

import type { DailySpendingBucket } from "@treasury-ops/shared";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis } from "recharts";

import { ChartTooltip } from "@/components/charts";

const dayFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric"
});
const fullDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "long"
});

export function DailySpendingChart({
  buckets,
  asOf
}: Readonly<{
  buckets: readonly DailySpendingBucket[];
  asOf: Date;
  privacyMode: boolean;
}>): ReactNode {
  if (buckets.length === 0) {
    return <p className="py-14 text-center text-sm text-foreground-muted">No calendar data yet.</p>;
  }

  const data = buckets.map((bucket) => ({
    day: dayFormatter.format(bucket.date),
    fullDate: fullDateFormatter.format(bucket.date),
    amountMinor: bucket.amountMinor,
    future: bucket.date.getTime() > asOf.getTime()
  }));

  return (
    <div
      role="img"
      aria-label={`Daily spending across ${buckets.length} days in the current month`}
      className="h-[184px] min-w-[560px] w-full"
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 760, height: 184 }}
      >
        <BarChart
          data={data}
          margin={{ top: 10, right: 6, left: 6, bottom: 0 }}
          barCategoryGap="18%"
        >
          <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tickMargin={6}
            interval="preserveStartEnd"
            tick={{
              fill: "var(--color-foreground-muted)",
              fontSize: 10,
              fontFamily: "var(--font-mono)"
            }}
          />
          <Tooltip
            cursor={{ fill: "color-mix(in srgb, var(--color-accent) 8%, transparent)", radius: 6 }}
            content={<ChartTooltip />}
            labelFormatter={(_label, payload) => {
              const first = payload[0];
              if (
                first !== undefined &&
                typeof first.payload === "object" &&
                first.payload !== null &&
                "fullDate" in first.payload &&
                typeof first.payload.fullDate === "string"
              ) {
                return first.payload.fullDate;
              }
              return String(_label ?? "");
            }}
          />
          <Bar
            dataKey="amountMinor"
            name="Spend"
            radius={[6, 6, 2, 2]}
            minPointSize={3}
            isAnimationActive={false}
          >
            {data.map((entry) => (
              <Cell
                key={entry.fullDate}
                fill={
                  entry.future || entry.amountMinor === 0
                    ? "var(--color-border)"
                    : "var(--color-chart-1)"
                }
                fillOpacity={entry.future ? 0.35 : entry.amountMinor === 0 ? 0.65 : 0.92}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
