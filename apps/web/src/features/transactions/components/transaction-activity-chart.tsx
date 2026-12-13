"use client";

import type { TransactionActivityDay } from "@treasury-ops/shared";
import type { ReactNode } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip } from "recharts";

const dayFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata"
});

type ActivityTooltipEntry = Readonly<{
  value?: number | string | readonly (number | string)[];
  payload?: Readonly<{ label?: string; transactionCount?: number }>;
}>;

type ActivityTooltipProps = Readonly<{
  active?: boolean;
  payload?: readonly ActivityTooltipEntry[];
}>;

function ActivityTooltip({ active, payload }: ActivityTooltipProps): ReactNode {
  if (!active || payload === undefined || payload.length === 0) return null;
  const first = payload[0];
  const label = first?.payload?.label ?? "";
  const count = first?.payload?.transactionCount ?? 0;

  return (
    <div className="glass-card rounded-xl px-2.5 py-1.5 text-xs shadow-xl">
      {label === "" ? null : (
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          {label}
        </p>
      )}
      <p className="tnum mt-0.5 font-mono font-semibold text-foreground">
        {count} {count === 1 ? "entry" : "entries"}
      </p>
    </div>
  );
}

export function TransactionActivityChart({
  activity
}: Readonly<{ activity: readonly TransactionActivityDay[] }>): ReactNode {
  if (activity.length === 0) return null;

  const total = activity.reduce((sum, day) => sum + day.transactionCount, 0);
  const data = activity.map((day) => ({
    date: day.date,
    label: dayFormatter.format(new Date(`${day.date}T12:00:00+05:30`)),
    transactionCount: day.transactionCount
  }));

  return (
    <div
      role="img"
      aria-label={`Daily transaction activity: ${total} transactions across ${activity.length} days`}
      className="h-[56px] w-full min-w-0"
    >
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 260, height: 56 }}>
        <BarChart
          data={data}
          margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
          barCategoryGap="16%"
        >
          <Tooltip
            cursor={{ fill: "color-mix(in srgb, var(--color-accent) 10%, transparent)", radius: 4 }}
            content={<ActivityTooltip />}
          />
          <Bar
            dataKey="transactionCount"
            name="Transactions"
            radius={[4, 4, 1, 1]}
            minPointSize={3}
            isAnimationActive={false}
          >
            {data.map((entry) => (
              <Cell
                key={entry.date}
                fill={entry.transactionCount === 0 ? "var(--color-border)" : "var(--color-accent)"}
                fillOpacity={entry.transactionCount === 0 ? 0.65 : 0.9}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
