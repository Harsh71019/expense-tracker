"use client";

import { formatSignedCompactMinor, type BudgetsOverviewSummary } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type BudgetsKpiStripProps = Readonly<{
  summary: BudgetsOverviewSummary;
}>;

export function BudgetsKpiStrip({ summary }: BudgetsKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const isOver = summary.remainingMinor < 0;

  return (
    <section
      aria-label="Budget summary metrics"
      className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
    >
      <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Planned Budget
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.plannedMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="mt-1.5 text-xs text-foreground-muted">
          {summary.activeBudgetCount} active category limit
          {summary.activeBudgetCount === 1 ? "" : "s"}
        </p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-warning)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Budgeted Spend
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.spentInBudgetedCategoriesMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="tnum mt-1.5 text-xs text-foreground-muted">
          {(summary.overallUtilizationBps / 100).toFixed(1)}% of planned limit
        </p>
      </SpotlightCard>

      <SpotlightCard
        spotlightColor={isOver ? "var(--color-expense)" : "var(--color-income)"}
        className="p-5"
      >
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          {isOver ? "Over planned amount" : "Remaining"}
        </p>
        <p
          className={`tnum mt-2 font-mono text-2xl font-bold tracking-tight ${
            isOver ? "text-expense" : "text-income"
          }`}
        >
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={Math.abs(summary.remainingMinor) / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="mt-1.5 text-xs text-foreground-muted">
          {isOver ? "Exceeded aggregate cap" : "Available within planned caps"}
        </p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Unbudgeted Leakage
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.unbudgetedSpentMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="mt-1.5 text-xs text-foreground-muted">Expenses outside budgeted categories</p>
      </SpotlightCard>
    </section>
  );
}
