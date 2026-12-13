"use client";

import { formatSignedCompactMinor, type EmiOverviewSummary } from "@treasury-ops/shared";
import { CalendarClock, CheckCircle2, CreditCard, Percent } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type EmiKpiStripProps = Readonly<{
  summary: EmiOverviewSummary;
}>;

export function EmiKpiStrip({ summary }: EmiKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const totalInterestMinor = summary.totalBilledInterestMinor + summary.totalProjectedInterestMinor;

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Remaining EMI Principal */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Remaining Principal
          </span>
          <CreditCard className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.totalRemainingPrincipalMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-accent/12 px-2 py-0.5 font-mono text-2xs font-semibold text-accent">
              {summary.totalActivePlans} active
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Stays inside card liability · never double-counted
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Next Expected Installment Outflow */}
      <SpotlightCard
        spotlightColor="var(--color-warning)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Next Cycle Outflow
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
                  value={summary.nextExpectedTotalMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-warning/15 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
              {summary.upcomingInstallmentsCount}{" "}
              {summary.upcomingInstallmentsCount === 1 ? "due" : "dues"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Estimated principal + interest for next billing cycle
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Principal Paid Off */}
      <SpotlightCard
        spotlightColor="var(--color-income)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Principal Cleared
          </span>
          <CheckCircle2 className="h-4 w-4 text-income" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-income">
              <CountUp value={summary.principalPaidPct} format={(v) => `${Math.round(v)}%`} />
            </p>
            <span className="tnum rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
              {summary.totalObservedInstallments} billed
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {fmtCompact(summary.totalBilledPrincipalMinor)} of{" "}
            {fmtCompact(summary.totalOriginalPrincipalMinor)} original
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Interest Footprint */}
      <SpotlightCard
        spotlightColor="var(--color-expense)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Interest Load
          </span>
          <Percent className="h-4 w-4 text-expense" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.totalBilledInterestMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            {summary.avgInterestRateBps !== null ? (
              <span className="tnum rounded-full bg-expense/12 px-2 py-0.5 font-mono text-2xs font-semibold text-expense">
                {(summary.avgInterestRateBps / 100).toFixed(1)}% avg p.a.
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.totalProjectedInterestMinor > 0
              ? `${fmtCompact(summary.totalProjectedInterestMinor)} est. left · ${fmtCompact(totalInterestMinor)} total`
              : "Billed interest across all tracked plans"}
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
