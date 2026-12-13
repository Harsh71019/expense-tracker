"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type ReceivableCounterpartyBreakdown,
  type ReceivablesOverviewSummary
} from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { BorderGlow, CountUp } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type ReceivableRecoveryHeroProps = Readonly<{
  summary: ReceivablesOverviewSummary;
  byCounterparty: readonly ReceivableCounterpartyBreakdown[];
  selectedCounterparty: string;
  onSelectCounterparty: (name: string) => void;
}>;

export function ReceivableRecoveryHero({
  summary,
  byCounterparty,
  selectedCounterparty,
  onSelectCounterparty
}: ReceivableRecoveryHeroProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  return (
    <BorderGlow glowColor="var(--color-chart-1)">
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        {/* Top Row: Outstanding Balance + Recovery Pills */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
                Receivables Recovery
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs text-foreground-muted">
                <span
                  className={`live-dot ${summary.overdueCount > 0 ? "text-expense" : "text-income"}`}
                  aria-hidden="true"
                />
                {summary.recoveryRatePct}% recovered overall
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="tnum text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {privacyMode ? (
                  "₹ ••••••"
                ) : (
                  <CountUp
                    value={summary.totalOutstandingMinor}
                    format={(value) => formatMinor(Math.round(value))}
                  />
                )}
              </span>
              <span className="text-sm font-medium text-foreground-muted">
                currently owed to you
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-2xl border border-income/25 bg-income/10 px-4 py-2.5">
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-income uppercase">
                Recovered
              </p>
              <p className="tnum mt-0.5 text-base font-bold text-foreground">
                {fmtCompact(summary.totalConfirmedRepaidMinor)}
              </p>
            </div>

            <div className="rounded-2xl border border-accent/25 bg-accent/10 px-4 py-2.5">
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-accent uppercase">
                30d Velocity
              </p>
              <p className="tnum mt-0.5 text-base font-bold text-foreground">
                {fmtCompact(summary.repaidLast30dMinor)}
              </p>
            </div>

            {summary.overdueMinor > 0 ? (
              <div className="rounded-2xl border border-expense/25 bg-expense/10 px-4 py-2.5">
                <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-expense uppercase">
                  Overdue
                </p>
                <p className="tnum mt-0.5 text-base font-bold text-expense">
                  {fmtCompact(summary.overdueMinor)}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Recovery Progress Bar */}
        {summary.totalOriginalPrincipalMinor > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-2xs text-foreground-muted">
              <span>Recovery progress ({summary.recoveryRatePct}% returned)</span>
              <span>{fmtCompact(summary.totalOutstandingMinor)} left</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted/80 p-0.5">
              {summary.recoveryRatePct > 0 ? (
                <div
                  className="h-full rounded-full bg-income transition-all duration-300"
                  style={{ width: `${summary.recoveryRatePct}%` }}
                />
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Interactive Per-Person Filter Chips */}
        {byCounterparty.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onSelectCounterparty("")}
              aria-pressed={selectedCounterparty === ""}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedCounterparty === ""
                  ? "border-accent bg-accent/15 text-foreground"
                  : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
              }`}
            >
              All people ({byCounterparty.length})
            </button>

            {byCounterparty.slice(0, 8).map((person) => {
              const isSelected =
                selectedCounterparty.toLowerCase() === person.counterpartyName.toLowerCase();
              return (
                <button
                  key={person.counterpartyName}
                  type="button"
                  onClick={() => onSelectCounterparty(isSelected ? "" : person.counterpartyName)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                    isSelected
                      ? "border-accent bg-accent/15 text-foreground"
                      : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
                  }`}
                >
                  <span className="font-semibold text-foreground">{person.counterpartyName}</span>
                  <span className="tnum font-mono text-2xs text-accent">
                    {fmtCompact(person.outstandingMinor)}
                  </span>
                  {person.overdueCount > 0 ? (
                    <span className="rounded-full bg-expense/15 px-1.5 py-0.5 font-mono text-2xs font-semibold text-expense">
                      {person.overdueCount} due
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </BorderGlow>
  );
}
