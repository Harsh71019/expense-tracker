"use client";

import { formatSignedCompactMinor, type LifetimeStats } from "@treasury-ops/shared";
import { Briefcase, Landmark, PiggyBank, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

export type LifetimeHeroCardsProps = Readonly<{
  stats: LifetimeStats;
}>;

function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return value >= 10 || value === 0 ? `${Math.round(value)}%` : `${value.toFixed(1)}%`;
}

export function LifetimeHeroCards({ stats }: LifetimeHeroCardsProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const { totals, span, salaryProgression, freelance } = stats;

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Lifetime Earned */}
      <SpotlightCard
        spotlightColor="var(--color-income)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Lifetime Earned
          </span>
          <Landmark className="h-4 w-4 text-income" aria-hidden="true" />
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={totals.earnedMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
              {span.activeYears} {span.activeYears === 1 ? "yr" : "yrs"}
            </span>
          </div>
          <p className="mt-1.5 truncate text-xs font-medium text-foreground">
            {span.activeMonths} active months{" "}
            <span className="font-normal text-foreground-muted">
              · {span.totalTransactions.toLocaleString("en-IN")} txns
            </span>
          </p>
          <p className="mt-0.5 truncate text-2xs text-foreground-muted">
            Spent {fmtCompact(totals.spentMinor)} across all consumption
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Invested & Wealth Kept */}
      <SpotlightCard
        spotlightColor="var(--color-chart-4)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Invested &amp; Saved
          </span>
          <PiggyBank className="h-4 w-4 text-[var(--color-chart-4)]" aria-hidden="true" />
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={totals.investedMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            {totals.investedRatePct !== null ? (
              <span className="tnum rounded-full bg-[var(--color-chart-4)]/15 px-2 py-0.5 font-mono text-2xs font-semibold text-[var(--color-chart-4)]">
                {formatPct(totals.investedRatePct)} invested
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 truncate text-xs font-medium text-foreground">
            {fmtCompact(totals.savedMinor)}{" "}
            <span className="font-normal text-foreground-muted">
              retained ({formatPct(totals.savingsRatePct)})
            </span>
          </p>
          <p className="mt-0.5 truncate text-2xs text-foreground-muted">
            Current net worth: {fmtCompact(totals.currentNetWorthMinor)}
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Career Salary */}
      <SpotlightCard
        spotlightColor="var(--color-accent)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Career Salary
          </span>
          <Briefcase className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={salaryProgression.totalMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            {salaryProgression.growthMultiple !== null ? (
              <span className="tnum rounded-full bg-accent/15 px-2 py-0.5 font-mono text-2xs font-semibold text-accent">
                {salaryProgression.growthMultiple}× growth
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 truncate text-xs font-medium text-foreground">
            {salaryProgression.paycheckCount}{" "}
            <span className="font-normal text-foreground-muted">
              {salaryProgression.paycheckCount === 1 ? "paycheck" : "paychecks"} logged
            </span>
          </p>
          <p className="mt-0.5 truncate text-2xs text-foreground-muted">
            {salaryProgression.firstYearAvgMonthlyMinor > 0 &&
            salaryProgression.latestYearAvgMonthlyMinor > 0
              ? `${fmtCompact(salaryProgression.firstYearAvgMonthlyMinor)}/mo → ${fmtCompact(salaryProgression.latestYearAvgMonthlyMinor)}/mo avg`
              : "Track salary credits to see progression"}
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Freelance & Side Income */}
      <SpotlightCard
        spotlightColor="var(--color-warning)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Freelance Earned
          </span>
          <Sparkles className="h-4 w-4 text-warning" aria-hidden="true" />
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={freelance.totalMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            {freelance.shareOfEarnedPct !== null && freelance.totalMinor > 0 ? (
              <span className="tnum rounded-full bg-warning/15 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
                {formatPct(freelance.shareOfEarnedPct)} of total
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 truncate text-xs font-medium text-foreground">
            {freelance.paymentCount}{" "}
            <span className="font-normal text-foreground-muted">
              {freelance.paymentCount === 1 ? "payout" : "payouts"}
              {freelance.avgPaymentMinor > 0
                ? ` · ${fmtCompact(freelance.avgPaymentMinor)} avg`
                : ""}
            </span>
          </p>
          <p className="mt-0.5 truncate text-2xs text-foreground-muted">
            + {fmtCompact(totals.passiveMinor)} in dividends &amp; interest
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
