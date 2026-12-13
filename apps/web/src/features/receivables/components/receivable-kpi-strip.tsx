"use client";

import { formatSignedCompactMinor, type ReceivablesOverviewSummary } from "@treasury-ops/shared";
import { AlertTriangle, CheckCircle2, HandCoins, Percent } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

export function ReceivableKpiStrip({
  summary
}: Readonly<{ summary: ReceivablesOverviewSummary }>): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Outstanding */}
      <SpotlightCard
        spotlightColor="var(--color-warning)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Outstanding
          </span>
          <HandCoins className="h-4 w-4 text-warning" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.totalOutstandingMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-warning/15 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
              {summary.activeCount} active
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Across {summary.counterpartyCount}{" "}
            {summary.counterpartyCount === 1 ? "person" : "people"}
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Returned */}
      <SpotlightCard
        spotlightColor="var(--color-income)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Returned
          </span>
          <CheckCircle2 className="h-4 w-4 text-income" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-income">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.totalConfirmedRepaidMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
              {summary.settledCount} settled
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.repaidLast30dCount > 0
              ? `${fmtCompact(summary.repaidLast30dMinor)} recovered in last 30d`
              : "No repayments in last 30d"}
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Recovery Rate */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Recovery Rate
          </span>
          <Percent className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              <CountUp value={summary.recoveryRatePct} format={(v) => `${Math.round(v)}%`} />
            </p>
            <span className="tnum rounded-full bg-accent/12 px-2 py-0.5 font-mono text-2xs font-semibold text-accent">
              {fmtCompact(summary.totalOriginalPrincipalMinor)} lent
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Confirmed repayments vs total principal
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Overdue */}
      <SpotlightCard
        spotlightColor={summary.overdueCount > 0 ? "var(--color-expense)" : "var(--color-income)"}
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Overdue
          </span>
          <AlertTriangle
            className={`h-4 w-4 ${summary.overdueCount > 0 ? "text-expense" : "text-income"}`}
            aria-hidden="true"
          />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p
              className={`tnum text-2xl font-bold tracking-tight ${
                summary.overdueCount > 0 ? "text-expense" : "text-foreground"
              }`}
            >
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.overdueMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span
              className={`tnum rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${
                summary.overdueCount > 0 ? "bg-expense/15 text-expense" : "bg-income/12 text-income"
              }`}
            >
              {summary.overdueCount > 0 ? `${summary.overdueCount} past due` : "On schedule"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.overdueCount > 0
              ? "Active loans past their expected due date"
              : "No active loans past due date"}
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
