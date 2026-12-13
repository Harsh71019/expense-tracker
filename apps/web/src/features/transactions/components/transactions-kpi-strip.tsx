"use client";

import {
  formatSignedCompactMinor,
  type TransactionOverview,
  type TransactionOverviewRange
} from "@treasury-ops/shared";
import { ArrowDownLeft, ArrowUpRight, Flame, Layers, Tag } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { IconGlyph } from "@/features/categories";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const RANGE_LABELS: Record<TransactionOverviewRange, string> = {
  "30d": "30-day",
  "90d": "90-day",
  "1y": "12-month"
};

const countFormatter = new Intl.NumberFormat("en-IN");

type TransactionsKpiStripProps = Readonly<{
  overview: TransactionOverview | null;
  isLoading: boolean;
  isError: boolean;
  onFilterUncategorized: () => void;
}>;

export function TransactionsKpiStrip({
  overview,
  isLoading,
  isError,
  onFilterUncategorized
}: TransactionsKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();

  if (overview === null) {
    if (isError) {
      return (
        <p
          className="rounded-2xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense"
          role="alert"
        >
          Transaction overview could not be loaded. The ledger is still available below.
        </p>
      );
    }
    if (isLoading) {
      return (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-28 animate-pulse rounded-3xl border border-line bg-panel"
            />
          ))}
        </div>
      );
    }
    return null;
  }

  const { summary, highestExpense, topCategories } = overview;
  const topCategory = topCategories[0] ?? null;
  const rangeLabel = RANGE_LABELS[overview.range];
  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);
  const netPositive = summary.netMinor >= 0;

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Period Outflow */}
      <SpotlightCard
        spotlightColor="var(--color-expense)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            {rangeLabel} Outflow
          </span>
          <ArrowUpRight className="h-4 w-4 text-expense" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-expense">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.outflowMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-expense/12 px-2 py-0.5 font-mono text-2xs font-semibold text-expense">
              {countFormatter.format(summary.expenseCount)} expenses
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.expenseCount > 0
              ? `Avg ${fmtCompact(summary.avgExpenseMinor)} per expense`
              : "No posted ordinary expenses"}
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Period Inflow & Net */}
      <SpotlightCard
        spotlightColor="var(--color-income)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            {rangeLabel} Inflow
          </span>
          <ArrowDownLeft className="h-4 w-4 text-income" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-income">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.inflowMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span
              className={`tnum rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${
                netPositive ? "bg-income/12 text-income" : "bg-expense/12 text-expense"
              }`}
            >
              Net {netPositive ? "+" : "−"}
              {fmtCompact(Math.abs(summary.netMinor))}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Excludes internal transfers &amp; asset fundings
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Ledger Activity & Uncategorized Triage */}
      <SpotlightCard
        spotlightColor="var(--color-accent)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Ledger Volume
          </span>
          <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              <CountUp
                value={summary.transactionCount}
                format={(v) => countFormatter.format(Math.round(v))}
              />
            </p>
            {summary.uncategorizedCount > 0 ? (
              <button
                type="button"
                onClick={onFilterUncategorized}
                className="tnum inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-0.5 font-mono text-2xs font-semibold text-warning transition-opacity hover:opacity-80"
              >
                <Tag className="h-3 w-3" aria-hidden="true" />
                {summary.uncategorizedCount} uncategorized
              </button>
            ) : (
              <span className="rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
                All categorized
              </span>
            )}
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {countFormatter.format(summary.lifetimeTransactionCount)} entries all-time
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Top Category & Largest Expense */}
      <SpotlightCard
        spotlightColor="var(--color-chart-4)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Top Spend Driver
          </span>
          <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
        </div>
        {topCategory !== null ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-line bg-surface-muted/60 text-xs"
                  style={topCategory.color === undefined ? undefined : { color: topCategory.color }}
                >
                  <IconGlyph value={topCategory.icon ?? "●"} size={13} />
                </span>
                <p className="truncate text-base font-bold text-foreground">{topCategory.name}</p>
              </div>
              <span className="tnum shrink-0 font-mono text-sm font-bold text-foreground">
                {fmtCompact(topCategory.amountMinor)}
              </span>
            </div>
            <p className="mt-1.5 truncate text-2xs text-foreground-muted">
              {highestExpense !== null
                ? `Peak: ${highestExpense.description} (${fmtCompact(highestExpense.amountMinor)})`
                : `${topCategory.sharePct}% of ${rangeLabel} spend`}
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xl font-bold text-foreground-muted">—</p>
            <p className="mt-1 text-2xs text-foreground-muted">
              No categorized spend in this window
            </p>
          </div>
        )}
      </SpotlightCard>
    </div>
  );
}
