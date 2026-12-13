"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type EmiAccountSummary,
  type EmiOverviewSummary
} from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { BorderGlow, CountUp } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type EmiLiabilityHeroProps = Readonly<{
  summary: EmiOverviewSummary;
  byAccount: readonly EmiAccountSummary[];
  selectedAccountId: string;
  onSelectAccount: (accountId: string) => void;
}>;

export function EmiLiabilityHero({
  summary,
  byAccount,
  selectedAccountId,
  onSelectAccount
}: EmiLiabilityHeroProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const billedPct = summary.principalPaidPct;
  const remainingPct = Math.max(0, 100 - billedPct);

  return (
    <BorderGlow glowColor="var(--color-chart-1)">
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        {/* Top Row: Remaining EMI Principal + Summary Pills */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
                Credit Card EMI Exposure
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs text-foreground-muted">
                <span className="live-dot text-accent" aria-hidden="true" />
                {summary.totalActivePlans} active · {summary.totalCompletedPlans} completed
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="tnum text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {privacyMode ? (
                  "₹ ••••••"
                ) : (
                  <CountUp
                    value={summary.totalRemainingPrincipalMinor}
                    format={(value) => formatMinor(Math.round(value))}
                  />
                )}
              </span>
              <span className="text-sm font-medium text-foreground-muted">
                remaining EMI principal inside card balances
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-2xl border border-income/25 bg-income/10 px-4 py-2.5">
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-income uppercase">
                Cleared
              </p>
              <p className="tnum mt-0.5 text-base font-bold text-foreground">
                {fmtCompact(summary.totalBilledPrincipalMinor)}
              </p>
            </div>

            <div className="rounded-2xl border border-accent/25 bg-accent/10 px-4 py-2.5">
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-accent uppercase">
                Next Cycle
              </p>
              <p className="tnum mt-0.5 text-base font-bold text-foreground">
                {fmtCompact(summary.nextExpectedTotalMinor)}
              </p>
            </div>

            {summary.totalProjectedInterestMinor > 0 ? (
              <div className="rounded-2xl border border-expense/25 bg-expense/10 px-4 py-2.5">
                <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-expense uppercase">
                  Est. Interest Left
                </p>
                <p className="tnum mt-0.5 text-base font-bold text-expense">
                  {fmtCompact(summary.totalProjectedInterestMinor)}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Principal Paydown Progress Bar */}
        {summary.totalOriginalPrincipalMinor > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-2xs text-foreground-muted">
              <span>Payoff progress ({billedPct}% principal billed)</span>
              <span>{remainingPct}% remaining</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted/80 p-0.5">
              {billedPct > 0 ? (
                <div
                  className="h-full rounded-full bg-income transition-all duration-300"
                  style={{ width: `${billedPct}%` }}
                />
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Interactive Per-Card Filter Chips */}
        {byAccount.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onSelectAccount("all")}
              aria-pressed={selectedAccountId === "all"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedAccountId === "all"
                  ? "border-accent bg-accent/15 text-foreground"
                  : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
              }`}
            >
              All cards ({byAccount.length})
            </button>

            {byAccount.map((card) => {
              const isSelected = selectedAccountId === card.accountId;
              return (
                <button
                  key={card.accountId}
                  type="button"
                  onClick={() => onSelectAccount(isSelected ? "all" : card.accountId)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                    isSelected
                      ? "border-accent bg-accent/15 text-foreground"
                      : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
                  }`}
                >
                  <span className="font-semibold text-foreground">{card.accountName}</span>
                  <span className="tnum font-mono text-2xs text-accent">
                    {fmtCompact(card.remainingPrincipalMinor)}
                  </span>
                  <span className="font-mono text-2xs text-foreground-muted">
                    ({card.activePlansCount})
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </BorderGlow>
  );
}
