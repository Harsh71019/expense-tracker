"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type CashflowForecastEvent,
  type CashflowForecastPathPoint
} from "@treasury-ops/shared";
import { useId, useMemo } from "react";
import type { ReactNode } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { ChartCard } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { formatDay, formatLongDay } from "../model/cashflow-view";

type CashflowForecastChartProps = Readonly<{
  path: readonly CashflowForecastPathPoint[];
  events: readonly CashflowForecastEvent[];
  lowestDate: string;
  rangeEligible: boolean;
}>;

type ChartDatum = {
  date: string;
  label: string;
  baseMinor: number;
  band: [number, number];
  lowerMinor: number;
  upperMinor: number;
};

const TOOLTIP_EVENT_LIMIT = 5;

function signedMinor(minor: number): string {
  const rounded = Math.round(minor);
  if (rounded === 0) return formatMinor(0);
  return `${rounded < 0 ? "−" : ""}${formatMinor(Math.abs(rounded))}`;
}

function TrajectoryTooltip({
  active,
  payload,
  eventsByDate,
  privacyMode
}: Readonly<{
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
  eventsByDate: ReadonlyMap<string, readonly CashflowForecastEvent[]>;
  privacyMode: boolean;
}>): ReactNode {
  const datum = payload?.[0]?.payload;
  if (active !== true || !isChartDatum(datum)) return null;
  const allDayEvents = eventsByDate.get(datum.date) ?? [];
  const dayEvents = allDayEvents.slice(0, TOOLTIP_EVENT_LIMIT);
  const moreEvents = allDayEvents.length - dayEvents.length;
  const mask = (minor: number): string => (privacyMode ? "₹ ••••" : signedMinor(minor));
  return (
    <div className="glass-card min-w-[200px] max-w-[260px] rounded-2xl px-3.5 py-2.5 text-xs shadow-xl">
      <p className="mb-2 border-b border-line pb-1.5 font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
        {formatLongDay(datum.date)}
      </p>
      <dl className="space-y-1">
        <div className="flex justify-between gap-3">
          <dt className="text-foreground-muted">Projected</dt>
          <dd
            className={`tnum font-mono font-semibold ${
              datum.baseMinor < 0 ? "text-expense" : "text-foreground"
            }`}
          >
            {mask(datum.baseMinor)}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-foreground-muted">Range</dt>
          <dd className="tnum font-mono text-foreground-muted">
            {mask(datum.lowerMinor)} – {mask(datum.upperMinor)}
          </dd>
        </div>
      </dl>
      {dayEvents.length > 0 ? (
        <ul className="mt-2 space-y-1 border-t border-line pt-1.5">
          {dayEvents.map((event, index) => (
            <li key={`${event.label}-${index}`} className="flex justify-between gap-3">
              <span className="truncate text-foreground-muted">{event.label}</span>
              <span
                className={`tnum shrink-0 font-mono font-semibold ${
                  event.direction === "inflow" ? "text-income" : "text-expense"
                }`}
              >
                {privacyMode
                  ? "••"
                  : `${event.direction === "inflow" ? "+" : "−"}${formatSignedCompactMinor(event.amountMinor)}`}
              </span>
            </li>
          ))}
          {moreEvents > 0 ? (
            <li className="text-2xs text-foreground-muted">+{moreEvents} more scheduled</li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

function isChartDatum(value: unknown): value is ChartDatum {
  return (
    typeof value === "object" &&
    value !== null &&
    "date" in value &&
    "baseMinor" in value &&
    "lowerMinor" in value &&
    "upperMinor" in value
  );
}

export function CashflowForecastChart({
  path,
  events,
  lowestDate,
  rangeEligible
}: CashflowForecastChartProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const bandGradId = useId();
  const baseGradId = useId();

  const data = useMemo<ChartDatum[]>(
    () =>
      path.map((point) => ({
        date: point.date,
        label: formatDay(point.date),
        baseMinor: point.baseMinor,
        band: [point.lowerMinor, point.upperMinor],
        lowerMinor: point.lowerMinor,
        upperMinor: point.upperMinor
      })),
    [path]
  );
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CashflowForecastEvent[]>();
    for (const event of events) map.set(event.date, [...(map.get(event.date) ?? []), event]);
    return map;
  }, [events]);
  const markers = useMemo(() => {
    const byDate = new Map(data.map((datum) => [datum.date, datum]));
    return events
      .filter((event) => event.significant)
      .flatMap((event) => {
        const datum = byDate.get(event.date);
        return datum === undefined ? [] : [{ event, datum }];
      });
  }, [data, events]);

  if (data.length === 0) return null;
  const hasNegative = data.some((datum) => datum.lowerMinor < 0);
  const lowest = data.find((datum) => datum.date === lowestDate);

  const tableView = (
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-panel">
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th className="py-2 pr-4 font-semibold">Date</th>
            <th className="px-3 py-2 text-right font-semibold">Low</th>
            <th className="px-3 py-2 text-right font-semibold">Projected</th>
            <th className="py-2 pl-3 text-right font-semibold">High</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.map((datum) => (
            <tr key={datum.date} className="transition-colors hover:bg-surface-muted/40">
              <td className="py-2 pr-4 font-mono text-foreground">{datum.label}</td>
              <td className="tnum px-3 py-2 text-right font-mono text-foreground-muted">
                {privacyMode ? "₹ ••••" : signedMinor(datum.lowerMinor)}
              </td>
              <td
                className={`tnum px-3 py-2 text-right font-mono font-semibold ${
                  datum.baseMinor < 0 ? "text-expense" : "text-foreground"
                }`}
              >
                {privacyMode ? "₹ ••••" : signedMinor(datum.baseMinor)}
              </td>
              <td className="tnum py-2 pl-3 text-right font-mono text-foreground-muted">
                {privacyMode ? "₹ ••••" : signedMinor(datum.upperMinor)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <ChartCard
      eyebrow="Daily trajectory"
      title="Projected liquid balance"
      subtitle={
        rangeEligible
          ? "Point estimate with the calibrated historical range. Dots mark large scheduled movements."
          : "Point estimate with an indicative range — this horizon's range is not yet validated."
      }
      spotlightColor="var(--color-chart-1)"
      legend={
        <>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-2 rounded-full bg-chart-1" aria-hidden="true" />
            Projected
          </span>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-3 rounded-sm bg-chart-1/25" aria-hidden="true" />
            Range
          </span>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-2 rounded-full bg-income" aria-hidden="true" />
            Inflow
          </span>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-2 rounded-full bg-expense" aria-hidden="true" />
            Outflow
          </span>
        </>
      }
      table={tableView}
    >
      <div
        role="img"
        aria-label="Daily projected liquid balance with historical range and scheduled cash events"
        className="h-[300px] w-full min-w-0"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 720, height: 300 }}
        >
          <ComposedChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={bandGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.06} />
              </linearGradient>
              <linearGradient id={baseGradId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--color-chart-1)" />
                <stop offset="100%" stopColor="var(--color-accent)" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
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
              width={64}
              tickFormatter={(value: number) =>
                privacyMode ? "•••" : formatSignedCompactMinor(Math.round(value))
              }
              tick={{
                fill: "var(--color-foreground-muted)",
                fontSize: 11,
                fontFamily: "var(--font-mono)"
              }}
            />
            {hasNegative ? (
              <ReferenceLine y={0} stroke="var(--color-expense)" strokeDasharray="4 4" />
            ) : null}
            {lowest !== undefined ? (
              <ReferenceLine
                x={lowest.label}
                stroke="var(--color-warning)"
                strokeDasharray="2 4"
                label={{
                  value: "Lowest",
                  position: "insideTopRight",
                  fill: "var(--color-warning)",
                  fontSize: 10,
                  fontFamily: "var(--font-mono)"
                }}
              />
            ) : null}
            <Tooltip
              cursor={{
                stroke: "var(--color-line-strong)",
                strokeWidth: 1,
                strokeDasharray: "3 3"
              }}
              content={<TrajectoryTooltip eventsByDate={eventsByDate} privacyMode={privacyMode} />}
            />
            <Area
              type="monotone"
              dataKey="band"
              name="Range"
              stroke="none"
              fill={`url(#${bandGradId})`}
              isAnimationActive={false}
              activeDot={false}
            />
            <Line
              type="monotone"
              dataKey="baseMinor"
              name="Projected"
              stroke={`url(#${baseGradId})`}
              strokeWidth={2.5}
              dot={false}
              activeDot={{
                r: 5,
                fill: "var(--color-chart-1)",
                stroke: "var(--color-surface-elevated)",
                strokeWidth: 2
              }}
              isAnimationActive={false}
            />
            {markers.map(({ event, datum }, index) => (
              <ReferenceDot
                key={`${event.date}-${event.label}-${index}`}
                x={datum.label}
                y={datum.baseMinor}
                r={4.5}
                fill={event.direction === "inflow" ? "var(--color-income)" : "var(--color-expense)"}
                stroke="var(--color-surface-elevated)"
                strokeWidth={2}
                ifOverflow="extendDomain"
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
