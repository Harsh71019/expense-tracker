"use client";

import {
  formatSignedCompactMinor,
  type CashflowForecastEvent,
  type CashflowForecastOverviewSummary
} from "@treasury-ops/shared";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";

import { BorderGlow } from "@/components/bits";
import { SignedMoney } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { forecastHealth, formatLongDay, type EventFilter } from "../model/cashflow-view";

type CashflowRunwayHeroProps = Readonly<{
  summary: CashflowForecastOverviewSummary;
  events: readonly CashflowForecastEvent[];
  horizonDays: number;
  activeFilter: EventFilter;
  onSelectFilter: (filter: EventFilter) => void;
}>;

const HEALTH_COPY = {
  healthy: {
    label: "Runway clear",
    tone: "text-income",
    chip: "border-income/35 bg-income/10 text-income",
    glow: "var(--color-income)",
    Icon: CheckCircle2
  },
  watch: {
    label: "Watch the floor",
    tone: "text-warning",
    chip: "border-warning/35 bg-warning/10 text-warning",
    glow: "var(--color-warning)",
    Icon: AlertTriangle
  },
  shortfall: {
    label: "Shortfall projected",
    tone: "text-expense",
    chip: "border-expense/35 bg-expense/10 text-expense",
    glow: "var(--color-expense)",
    Icon: ShieldAlert
  }
} as const;

type Segment = Readonly<{
  key: string;
  label: string;
  minor: number;
  direction: "inflow" | "outflow";
  colorClass: string;
  filter: EventFilter | null;
}>;

function sumKind(
  events: readonly CashflowForecastEvent[],
  kind: CashflowForecastEvent["kind"]
): number {
  return events.filter((event) => event.kind === kind).reduce((sum, e) => sum + e.amountMinor, 0);
}

export function CashflowRunwayHero({
  summary,
  events,
  horizonDays,
  activeFilter,
  onSelectFilter
}: CashflowRunwayHeroProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const health = forecastHealth(summary);
  const copy = HEALTH_COPY[health];
  const Icon = copy.Icon;

  const segments: readonly Segment[] = [
    {
      key: "income",
      label: "Recurring income",
      minor: sumKind(events, "recurring_income"),
      direction: "inflow",
      colorClass: "bg-income",
      filter: "inflow"
    },
    {
      key: "recurring",
      label: "Recurring outflows",
      minor: sumKind(events, "recurring_expense"),
      direction: "outflow",
      colorClass: "bg-chart-3",
      filter: "outflow"
    },
    {
      key: "bills",
      label: "Card bills",
      minor: sumKind(events, "card_bill"),
      direction: "outflow",
      colorClass: "bg-warning",
      filter: "card_bill"
    },
    {
      key: "variable",
      label: "Variable spend (est.)",
      minor: Math.max(0, summary.variableSpendMinor),
      direction: "outflow",
      colorClass: "bg-expense",
      filter: null
    }
  ];
  const gross = segments.reduce((sum, segment) => sum + segment.minor, 0);

  const headline =
    health === "shortfall" && summary.firstNegativeDate !== null
      ? `Balance is projected to go negative on ${formatLongDay(summary.firstNegativeDate)}, staying below zero for ${summary.daysBelowZero} of the next ${horizonDays} days.`
      : health === "watch"
        ? `The point estimate stays positive, but the conservative range dips below zero around ${formatLongDay(summary.lowestBalance.date)}.`
        : `Liquid cash stays positive for the next ${horizonDays} days, bottoming out on ${formatLongDay(summary.lowestBalance.date)}.`;

  return (
    <BorderGlow className="w-full" glowColor={copy.glow}>
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
        <div className="space-y-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-2xs font-semibold tracking-[0.14em] uppercase ${copy.chip}`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.label}
          </span>
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Projected balance in {horizonDays} days
            </p>
            <SignedMoney minor={summary.projectedEndMinor} size="hero" />
          </div>
          <p className="max-w-md text-sm leading-relaxed text-foreground-muted">{headline}</p>
        </div>

        <div className="space-y-3">
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Where the money moves
          </p>
          <div
            className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted"
            role="img"
            aria-label="Share of scheduled and estimated cash movement by type"
          >
            {gross > 0
              ? segments.map((segment) =>
                  segment.minor > 0 ? (
                    <span
                      key={segment.key}
                      className={`${segment.colorClass} h-full`}
                      style={{ width: `${(segment.minor / gross) * 100}%` }}
                    />
                  ) : null
                )
              : null}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {segments.map((segment) => {
              const selectable = segment.filter !== null;
              const selected = selectable && activeFilter === segment.filter;
              const content = (
                <>
                  <span className="flex items-center gap-2 text-xs text-foreground-muted">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${segment.colorClass}`}
                      aria-hidden="true"
                    />
                    {segment.label}
                  </span>
                  <span
                    className={`tnum font-mono text-sm font-semibold ${
                      segment.direction === "inflow" ? "text-income" : "text-foreground"
                    }`}
                  >
                    {privacyMode
                      ? "₹ ••••"
                      : `${segment.direction === "inflow" ? "+" : "−"}${formatSignedCompactMinor(segment.minor)}`}
                  </span>
                </>
              );
              const base =
                "flex w-full items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors";
              return (
                <li key={segment.key}>
                  {selectable && segment.filter !== null ? (
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        const filter = segment.filter;
                        if (filter !== null) onSelectFilter(selected ? "all" : filter);
                      }}
                      className={`${base} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        selected
                          ? "border-accent/50 bg-accent/10"
                          : "border-line bg-surface-muted/45 hover:border-line-strong"
                      }`}
                    >
                      {content}
                    </button>
                  ) : (
                    <div className={`${base} border-dashed border-line bg-surface-muted/25`}>
                      {content}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </BorderGlow>
  );
}
