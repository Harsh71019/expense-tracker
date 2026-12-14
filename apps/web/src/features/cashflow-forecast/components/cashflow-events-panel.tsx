"use client";

import { formatSignedCompactMinor, type CashflowForecastEvent } from "@treasury-ops/shared";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, CreditCard, Repeat } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, RubberSegment, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import {
  EVENT_FILTERS,
  filterEvents,
  formatLongDay,
  groupEventsByDay,
  type EventFilter
} from "../model/cashflow-view";

type CashflowEventsPanelProps = Readonly<{
  events: readonly CashflowForecastEvent[];
  filter: EventFilter;
  onFilterChange: (filter: EventFilter) => void;
}>;

const INITIAL_DAY_LIMIT = 10;

const KIND_META = {
  recurring_income: { label: "Recurring income", Icon: ArrowDownLeft, tone: "text-income" },
  recurring_expense: { label: "Recurring", Icon: Repeat, tone: "text-chart-3" },
  card_bill: { label: "Card bill", Icon: CreditCard, tone: "text-warning" }
} as const;

export function CashflowEventsPanel({
  events,
  filter,
  onFilterChange
}: CashflowEventsPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [showAll, setShowAll] = useState(false);
  const groups = groupEventsByDay(filterEvents(events, filter));
  const visibleGroups = showAll ? groups : groups.slice(0, INITIAL_DAY_LIMIT);
  const hiddenDays = groups.length - visibleGroups.length;

  return (
    <SpotlightCard
      as="section"
      aria-labelledby="cash-events-heading"
      spotlightColor="var(--color-accent)"
      spotlightSize={460}
      className="flex flex-col gap-4 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
            Scheduled cash events
          </p>
          <h2
            id="cash-events-heading"
            className="mt-1.5 text-lg font-bold tracking-tight text-foreground"
          >
            What is coming up
          </h2>
          <p className="mt-1 text-xs text-foreground-muted">
            Confirmed recurring streams and unpaid card bills inside this window.
          </p>
        </div>
        <RubberSegment
          options={EVENT_FILTERS}
          value={filter}
          onChange={onFilterChange}
          ariaLabel="Filter scheduled cash events"
          size="sm"
        />
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface-muted/30 p-6 text-center">
          <CalendarDays className="mx-auto h-5 w-5 text-foreground-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-foreground">
            {events.length === 0
              ? "No scheduled movements in this window"
              : "Nothing matches this filter"}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            {events.length === 0 ? (
              <>
                Confirm detected subscriptions and salary in{" "}
                <Link href="/recurring" className="font-semibold text-accent hover:underline">
                  Recurring
                </Link>{" "}
                to make them part of the forecast.
              </>
            ) : (
              "Switch the filter to see other movements."
            )}
          </p>
        </div>
      ) : (
        <AnimatedList className="space-y-3">
          {visibleGroups.map((group, groupIndex) => (
            <AnimatedListItem key={group.date} index={groupIndex}>
              <div className="rounded-2xl border border-line bg-surface-muted/40 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                    {formatLongDay(group.date)}
                  </p>
                  <span
                    className={`tnum font-mono text-2xs font-semibold ${
                      group.netMinor >= 0 ? "text-income" : "text-expense"
                    }`}
                  >
                    {privacyMode ? "••" : `net ${formatSignedCompactMinor(group.netMinor)}`}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {group.events.map((event, index) => {
                    const meta = KIND_META[event.kind];
                    const Icon = meta.Icon;
                    return (
                      <li
                        key={`${event.label}-${index}`}
                        className="flex items-center justify-between gap-3 rounded-xl px-1 py-1"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-elevated ${meta.tone}`}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-foreground">
                              {event.label}
                              {event.count > 1 ? (
                                <span className="ml-1.5 font-mono text-2xs font-semibold text-foreground-muted">
                                  ×{event.count}
                                </span>
                              ) : null}
                            </span>
                            <span className="block text-2xs text-foreground-muted">
                              {meta.label}
                              {event.significant ? (
                                <span className="ml-1.5 rounded-full bg-accent/12 px-1.5 py-px font-mono font-semibold text-accent">
                                  large
                                </span>
                              ) : null}
                            </span>
                          </span>
                        </span>
                        <span
                          className={`tnum flex shrink-0 items-center gap-1 font-mono text-sm font-semibold ${
                            event.direction === "inflow" ? "text-income" : "text-foreground"
                          }`}
                        >
                          {event.direction === "inflow" ? (
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : null}
                          {privacyMode
                            ? "₹ ••••"
                            : `${event.direction === "inflow" ? "+" : "−"}${formatSignedCompactMinor(event.amountMinor)}`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </AnimatedListItem>
          ))}
        </AnimatedList>
      )}
      {hiddenDays > 0 || showAll ? (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="self-center rounded-full border border-line bg-surface-muted/60 px-3.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {showAll
            ? "Show fewer days"
            : `Show ${hiddenDays} more day${hiddenDays === 1 ? "" : "s"}`}
        </button>
      ) : null}
    </SpotlightCard>
  );
}
