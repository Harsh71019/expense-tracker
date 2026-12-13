"use client";

import {
  formatSignedCompactMinor,
  type MonthlyPace,
  type SalaryPulse,
  type TopSpendingItem
} from "@treasury-ops/shared";
import {
  ArrowDownRight,
  ArrowUpRight,
  Flame,
  PiggyBank,
  ShoppingBag,
  TrendingUp
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const TARGET_INVEST_PCT = 20;

export type SalaryAccountabilityCardsProps = Readonly<{
  pulse: SalaryPulse;
  pace: MonthlyPace | null;
  topSpending: readonly TopSpendingItem[];
}>;

function pctOfSalary(amountMinor: number, salaryMinor: number): number | null {
  if (salaryMinor <= 0) return null;
  return (amountMinor / salaryMinor) * 100;
}

function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return value >= 10 || value === 0 ? `${Math.round(value)}%` : `${value.toFixed(1)}%`;
}

export function SalaryAccountabilityCards({
  pulse,
  pace,
  topSpending
}: SalaryAccountabilityCardsProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  // Card 1: Biggest Money Drain
  const topDrain = topSpending[0] ?? null;
  const secondDrain = topSpending[1] ?? null;
  const topDrainPct =
    topDrain !== null ? pctOfSalary(topDrain.amountMinor, pulse.salaryMinor) : null;
  const isUncategorizedTop = topDrain !== null && topDrain.categoryId === undefined;

  // Card 2: Invested % of Salary (vs 20% wealth target)
  const investedPct = pulse.investedRatePct ?? pctOfSalary(pulse.investedMinor, pulse.salaryMinor);
  const targetInvestMinor = Math.round((pulse.salaryMinor * TARGET_INVEST_PCT) / 100);
  const investGapMinor = Math.max(0, targetInvestMinor - pulse.investedMinor);
  const investProgressPct =
    investedPct !== null ? Math.min(100, Math.max(0, (investedPct / TARGET_INVEST_PCT) * 100)) : 0;

  // Card 3: Spent on Everything Else (% of salary + daily burn + pace vs last month)
  const spentPct = pulse.spentRatePct ?? pctOfSalary(pulse.spentMinor, pulse.salaryMinor);
  const dailyAvgSpendMinor =
    pulse.daysElapsed > 0 ? Math.round(pulse.spentMinor / pulse.daysElapsed) : 0;
  const paceDelta = pace?.paceDeltaPct ?? pulse.deltas.spentDeltaPct;

  // Card 4: Daily Safe Limit (guardrail to protect savings)
  const isOverBudget = pulse.freeToSpendMinor <= 0 && pulse.daysRemaining > 0;

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Biggest Money Drain */}
      <SpotlightCard
        spotlightColor="var(--color-expense)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Biggest Drain
          </span>
          <Flame className="h-4 w-4 text-expense" aria-hidden="true" />
        </div>

        {topDrain !== null ? (
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="tnum text-2xl font-bold tracking-tight text-foreground">
                {privacyMode ? (
                  "₹ ••••"
                ) : (
                  <CountUp
                    value={topDrain.amountMinor}
                    format={(v) => formatSignedCompactMinor(Math.round(v))}
                  />
                )}
              </p>
              {topDrainPct !== null ? (
                <span className="tnum rounded-full bg-expense/12 px-2 py-0.5 font-mono text-2xs font-semibold text-expense">
                  {formatPct(topDrainPct)} of salary
                </span>
              ) : null}
            </div>
            <p className="mt-1.5 truncate text-xs font-medium text-foreground">
              {topDrain.name}{" "}
              <span className="font-normal text-foreground-muted">
                · {topDrain.txnCount} {topDrain.txnCount === 1 ? "txn" : "txns"}
              </span>
            </p>
            <p className="mt-0.5 truncate text-2xs text-foreground-muted">
              {isUncategorizedTop ? (
                <Link href="/transactions" className="font-medium text-accent hover:underline">
                  Tag these in ledger to see true spend →
                </Link>
              ) : secondDrain !== null ? (
                <>
                  Next: {secondDrain.name} ({fmtCompact(secondDrain.amountMinor)})
                </>
              ) : (
                "Top outflow category this month"
              )}
            </p>
          </div>
        ) : (
          <div>
            <p className="tnum text-2xl font-bold text-foreground">₹0</p>
            <p className="mt-1 text-xs text-foreground-muted">No spending logged yet</p>
          </div>
        )}
      </SpotlightCard>

      {/* 2. Invested from Salary */}
      <SpotlightCard
        spotlightColor="var(--color-chart-4)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Invested of Salary
          </span>
          <TrendingUp className="h-4 w-4 text-[var(--color-chart-4)]" aria-hidden="true" />
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {formatPct(investedPct)}
            </p>
            <span className="tnum rounded-full bg-[var(--color-chart-4)]/15 px-2 py-0.5 font-mono text-2xs font-semibold text-[var(--color-chart-4)]">
              {fmtCompact(pulse.investedMinor)}
            </span>
          </div>

          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
            role="progressbar"
            aria-label="Investment progress toward 20% of salary"
            aria-valuenow={Math.round(investProgressPct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-[var(--color-chart-4)] transition-all duration-500"
              style={{ width: `${investProgressPct}%` }}
            />
          </div>

          <p className="mt-1.5 truncate text-2xs text-foreground-muted">
            {pulse.salaryMinor <= 0 ? (
              "Set monthly salary to track %"
            ) : investGapMinor > 0 ? (
              <>
                <strong className="tnum font-semibold text-foreground">
                  {fmtCompact(investGapMinor)}
                </strong>{" "}
                more to hit {TARGET_INVEST_PCT}% wealth target
              </>
            ) : (
              <span className="font-medium text-income">
                Above {TARGET_INVEST_PCT}% wealth target — keep going
              </span>
            )}
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Spent on Everything Else */}
      <SpotlightCard
        spotlightColor="var(--color-warning)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Spent on Other
          </span>
          <ShoppingBag className="h-4 w-4 text-warning" aria-hidden="true" />
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {formatPct(spentPct)}
            </p>
            {paceDelta !== null ? (
              <span
                className={`tnum inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${
                  paceDelta <= 0 ? "bg-income/12 text-income" : "bg-expense/12 text-expense"
                }`}
              >
                {paceDelta > 0 ? (
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                )}
                {paceDelta > 0 ? `+${Math.round(paceDelta)}%` : `${Math.round(paceDelta)}%`} pace
              </span>
            ) : null}
          </div>

          <p className="mt-1.5 truncate text-xs font-medium text-foreground">
            {fmtCompact(pulse.spentMinor)}{" "}
            <span className="font-normal text-foreground-muted">spent across categories</span>
          </p>
          <p className="mt-0.5 truncate text-2xs text-foreground-muted">
            {pulse.daysElapsed > 0
              ? `Burning ${fmtCompact(dailyAvgSpendMinor)}/day avg (${pulse.daysElapsed}d elapsed)`
              : "No days elapsed yet"}
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Daily Safe Limit (Savings Guardrail) */}
      <SpotlightCard
        spotlightColor={isOverBudget ? "var(--color-expense)" : "var(--color-income)"}
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            {pulse.daysRemaining > 0 ? "Daily Safe Limit" : "Salary Saved"}
          </span>
          <PiggyBank
            className={`h-4 w-4 ${isOverBudget ? "text-expense" : "text-income"}`}
            aria-hidden="true"
          />
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {pulse.daysRemaining > 0 ? (
                <>
                  {fmtCompact(pulse.dailySafeSpendMinor)}
                  <span className="text-sm font-medium text-foreground-muted">/d</span>
                </>
              ) : (
                fmtCompact(pulse.savedMinor)
              )}
            </p>
            {pulse.savingsRatePct !== null ? (
              <span
                className={`tnum rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${
                  pulse.savingsRatePct >= 25
                    ? "bg-income/12 text-income"
                    : pulse.savingsRatePct >= 0
                      ? "bg-warning/15 text-warning"
                      : "bg-expense/12 text-expense"
                }`}
              >
                {Math.round(pulse.savingsRatePct)}% saved
              </span>
            ) : null}
          </div>

          <p className="mt-1.5 truncate text-xs font-medium text-foreground">
            {isOverBudget ? (
              <span className="text-expense">Over safe pace — pause non-essentials</span>
            ) : pulse.daysRemaining > 0 ? (
              <>
                {fmtCompact(pulse.freeToSpendMinor)}{" "}
                <span className="font-normal text-foreground-muted">
                  free for {pulse.daysRemaining}d
                </span>
              </>
            ) : (
              <>
                {fmtCompact(pulse.savedMinor)}{" "}
                <span className="font-normal text-foreground-muted">kept from salary</span>
              </>
            )}
          </p>
          <p className="mt-0.5 truncate text-2xs text-foreground-muted">
            {pulse.committedRemainingMinor > 0
              ? `After ${fmtCompact(pulse.committedRemainingMinor)} in bills & recurring`
              : "No remaining bills due this month"}
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
