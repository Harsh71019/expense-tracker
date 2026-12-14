import type {
  CashflowForecastEvent,
  CashflowForecastHorizon,
  CashflowForecastOverviewSummary
} from "@treasury-ops/shared";

export const HORIZON_OPTIONS = [
  { value: "30", label: "30D" },
  { value: "60", label: "60D" },
  { value: "90", label: "90D" }
] as const;

export type HorizonOptionValue = (typeof HORIZON_OPTIONS)[number]["value"];

/** Accepts only 30/60/90 from a URL param, defaulting safely to 30. */
export function parseHorizon(
  value: string | readonly string[] | undefined
): CashflowForecastHorizon {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "60") return 60;
  if (raw === "90") return 90;
  return 30;
}

export function horizonOptionValue(days: CashflowForecastHorizon): HorizonOptionValue {
  if (days === 60) return "60";
  if (days === 90) return "90";
  return "30";
}

const dayFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata"
});
const longDayFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});
const timestampFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata"
});

/** IST calendar date (YYYY-MM-DD) → "16 Aug". */
export function formatDay(date: string): string {
  return dayFormatter.format(new Date(`${date}T00:00:00+05:30`));
}

/** IST calendar date (YYYY-MM-DD) → "Sun, 16 Aug 2026". */
export function formatLongDay(date: string): string {
  return longDayFormatter.format(new Date(`${date}T00:00:00+05:30`));
}

export function formatTimestamp(value: Date): string {
  return timestampFormatter.format(value);
}

/** Coarse, human snapshot age: "just now", "3h ago", "2d ago". */
export function snapshotAge(computedAt: Date, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - computedAt.getTime()) / 60_000));
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Snapshots are refreshed nightly; anything older than ~36h is worth flagging. */
export function isSnapshotStale(computedAt: Date, now: Date): boolean {
  return now.getTime() - computedAt.getTime() > 36 * 60 * 60 * 1000;
}

export type ForecastHealth = "healthy" | "watch" | "shortfall";

/**
 * shortfall: the point-estimate path goes negative inside the window.
 * watch: only the conservative end of the range dips below zero.
 */
export function forecastHealth(summary: CashflowForecastOverviewSummary): ForecastHealth {
  if (summary.firstNegativeDate !== null) return "shortfall";
  if (summary.lowestBalance.lowerMinor < 0) return "watch";
  return "healthy";
}

export const EVENT_FILTERS = [
  { value: "all", label: "All" },
  { value: "inflow", label: "Inflows" },
  { value: "outflow", label: "Outflows" },
  { value: "card_bill", label: "Card bills" }
] as const;

export type EventFilter = (typeof EVENT_FILTERS)[number]["value"];

export function filterEvents(
  events: readonly CashflowForecastEvent[],
  filter: EventFilter
): readonly CashflowForecastEvent[] {
  if (filter === "all") return events;
  if (filter === "card_bill") return events.filter((event) => event.kind === "card_bill");
  return events.filter((event) => event.direction === filter);
}

/** Same-day events sharing a label and kind, collapsed into one row. */
export type CollapsedEvent = Readonly<{
  label: string;
  kind: CashflowForecastEvent["kind"];
  direction: CashflowForecastEvent["direction"];
  amountMinor: number;
  count: number;
  significant: boolean;
}>;

export type EventDayGroup = Readonly<{
  date: string;
  netMinor: number;
  events: readonly CollapsedEvent[];
}>;

/**
 * Groups date-sorted events by IST day, preserving order, and collapses
 * same-day duplicates (detected streams often repeat a merchant) into one row
 * with a count, so a busy schedule stays scannable.
 */
export function groupEventsByDay(
  events: readonly CashflowForecastEvent[]
): readonly EventDayGroup[] {
  const groups: { date: string; netMinor: number; rows: Map<string, CollapsedEvent> }[] = [];
  for (const event of events) {
    const signed = event.direction === "inflow" ? event.amountMinor : -event.amountMinor;
    let group = groups.at(-1);
    if (group?.date !== event.date) {
      group = { date: event.date, netMinor: 0, rows: new Map() };
      groups.push(group);
    }
    group.netMinor += signed;
    const key = `${event.kind}|${event.label}`;
    const existing = group.rows.get(key);
    group.rows.set(
      key,
      existing === undefined
        ? {
            label: event.label,
            kind: event.kind,
            direction: event.direction,
            amountMinor: event.amountMinor,
            count: 1,
            significant: event.significant
          }
        : {
            ...existing,
            amountMinor: existing.amountMinor + event.amountMinor,
            count: existing.count + 1,
            significant: existing.significant || event.significant
          }
    );
  }
  return groups.map((group) => ({
    date: group.date,
    netMinor: group.netMinor,
    events: [...group.rows.values()]
  }));
}
