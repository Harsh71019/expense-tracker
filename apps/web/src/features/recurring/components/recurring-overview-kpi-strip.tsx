"use client";

import {
  formatSignedCompactMinor,
  type RecurringOverviewSummary,
  type RecurringStats
} from "@treasury-ops/shared";
import { CalendarClock, Flame, Repeat, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type RecurringOverviewKpiStripProps = Readonly<{
  summary: RecurringOverviewSummary;
  stats: RecurringStats;
}>;

export function RecurringOverviewKpiStrip({
  summary,
  stats
}: RecurringOverviewKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Monthly Commitment */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Monthly Commitment
          </span>
          <Repeat className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.monthlyCommitmentMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
              {stats.activeRules} active
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Normalized monthly burn · {stats.pausedRules} paused
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Annualized Cost */}
      <SpotlightCard
        spotlightColor="var(--color-expense)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Annualized Cost
          </span>
          <Flame className="h-4 w-4 text-expense" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-expense">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.annualizedCostMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-surface-muted px-2 py-0.5 font-mono text-2xs font-semibold text-foreground-muted">
              12M run
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.annualizedIncomeMinor > 0
              ? `Recurring income: ${fmtCompact(summary.annualizedIncomeMinor)} / yr`
              : `${stats.twelveMonthForecast.transactionCount} scheduled postings / yr`}
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Due Next 7d */}
      <SpotlightCard
        spotlightColor="var(--color-warning)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Due Next 7d
          </span>
          <CalendarClock className="h-4 w-4 text-warning" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.dueNext7dExpenseMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-warning/15 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
              {summary.dueNext7dCount} {summary.dueNext7dCount === 1 ? "due" : "dues"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.dueNext7dIncomeMinor > 0
              ? `Plus ${fmtCompact(summary.dueNext7dIncomeMinor)} scheduled income`
              : `30-day outflow: ${fmtCompact(stats.upcomingExpenseMinor)}`}
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Detected Streams */}
      <SpotlightCard
        spotlightColor="var(--color-chart-4)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Detected Streams
          </span>
          <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              <CountUp value={summary.detectedStreamsCount} format={(v) => `${Math.round(v)}`} />
            </p>
            <span
              className={`tnum rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${
                summary.pendingReconciliationsCount > 0
                  ? "bg-warning/15 text-warning"
                  : "bg-income/12 text-income"
              }`}
            >
              {summary.pendingReconciliationsCount > 0
                ? `${summary.pendingReconciliationsCount} reconcile`
                : "Queue clear"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.detectedStreamsCount > 0
              ? "Auto-discovered patterns ready to convert"
              : "No pending pattern suggestions"}
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
