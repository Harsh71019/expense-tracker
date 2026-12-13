"use client";

import { formatMinor, formatSignedCompactMinor, type SalaryPulse } from "@treasury-ops/shared";
import { Settings } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BorderGlow, CountUp } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type SalaryPulseHeroProps = Readonly<{
  pulse: SalaryPulse;
}>;

function clampPct(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(100, value);
}

function formatSignedExactMinor(minor: number): string {
  const rounded = Math.round(minor);
  return `${rounded < 0 ? "−" : ""}${formatMinor(Math.abs(rounded))}`;
}

export function SalaryPulseHero({ pulse }: SalaryPulseHeroProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmt = (minor: number): string => (privacyMode ? "₹ ••••••" : formatSignedExactMinor(minor));
  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const base = Math.max(1, pulse.salaryMinor, pulse.spentMinor + pulse.investedMinor);
  const spentWidth = clampPct((pulse.spentMinor / base) * 100);
  const investedWidth = clampPct((pulse.investedMinor / base) * 100);
  const committedWidth = clampPct(
    (Math.min(pulse.committedRemainingMinor, Math.max(0, pulse.leftOfSalaryMinor)) / base) * 100
  );
  const freeWidth = clampPct(100 - spentWidth - investedWidth - committedWidth);
  const isOverSalary = pulse.leftOfSalaryMinor < 0;

  const salaryLabel =
    pulse.salarySource === "configured"
      ? "Net monthly salary"
      : pulse.salarySource === "actual_income"
        ? "Income received this month"
        : "No salary configured yet";

  return (
    <BorderGlow glowColor="var(--color-chart-2)">
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        {/* Top Row: Left of Salary + Net Salary */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
              Monthly Salary Pulse
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                className={`tnum text-3xl font-bold tracking-tight sm:text-4xl ${
                  isOverSalary ? "text-expense" : "text-foreground"
                }`}
              >
                {privacyMode ? (
                  "₹ ••••••"
                ) : (
                  <CountUp
                    value={Math.abs(pulse.leftOfSalaryMinor)}
                    format={(value) =>
                      `${isOverSalary ? "−" : ""}${formatMinor(Math.round(value))}`
                    }
                  />
                )}
              </span>
              <span className="text-sm font-medium text-foreground-muted">
                {isOverSalary ? "over current salary" : "left of current salary"}
              </span>
            </div>
            <p className="mt-1 text-sm text-foreground-muted">
              {pulse.daysRemaining > 0 ? (
                <>
                  Safe daily spend:{" "}
                  <strong className="tnum font-semibold text-foreground">
                    {fmtCompact(pulse.dailySafeSpendMinor)}/day
                  </strong>{" "}
                  for the remaining {pulse.daysRemaining}{" "}
                  {pulse.daysRemaining === 1 ? "day" : "days"}
                  {pulse.committedRemainingMinor > 0
                    ? ` (after ${fmtCompact(pulse.committedRemainingMinor)} due in bills/recurring)`
                    : ""}
                </>
              ) : (
                <>
                  Month closed with{" "}
                  <strong className="tnum font-semibold text-foreground">
                    {fmtCompact(pulse.savedMinor)}
                  </strong>{" "}
                  saved (
                  {pulse.savingsRatePct !== null ? `${Math.round(pulse.savingsRatePct)}%` : "—"})
                </>
              )}
            </p>
          </div>

          <div className="shrink-0">
            {pulse.salarySource === "none" ? (
              <Link
                href="/settings"
                className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                Set salary
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/50 px-3 py-1.5 font-mono text-xs text-foreground-muted">
                {salaryLabel}:{" "}
                <strong className="tnum font-semibold text-foreground">
                  {fmt(pulse.salaryMinor)}
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* Stacked Salary Allocation Bar */}
        <div className="flex flex-col gap-3">
          <div
            className="flex h-3.5 w-full overflow-hidden rounded-full bg-surface-muted/80 p-0.5 ring-1 ring-line"
            role="img"
            aria-label="Salary allocation breakdown"
          >
            {spentWidth > 0 ? (
              <div
                className="h-full rounded-l-full bg-expense transition-all duration-500"
                style={{ width: `${spentWidth}%` }}
                title={`Spent: ${fmt(pulse.spentMinor)}`}
              />
            ) : null}
            {investedWidth > 0 ? (
              <div
                className="h-full bg-[var(--color-chart-4)] transition-all duration-500"
                style={{ width: `${investedWidth}%` }}
                title={`Invested: ${fmt(pulse.investedMinor)}`}
              />
            ) : null}
            {committedWidth > 0 ? (
              <div
                className="h-full bg-warning transition-all duration-500"
                style={{ width: `${committedWidth}%` }}
                title={`Committed: ${fmt(pulse.committedRemainingMinor)}`}
              />
            ) : null}
            {freeWidth > 0 ? (
              <div
                className="h-full rounded-r-full bg-income transition-all duration-500"
                style={{ width: `${freeWidth}%` }}
                title={`Free left: ${fmt(Math.max(0, pulse.freeToSpendMinor))}`}
              />
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <AllocationLegendItem
              dotClass="bg-expense"
              label="Spent"
              value={fmtCompact(pulse.spentMinor)}
              pct={pulse.spentRatePct}
            />
            <AllocationLegendItem
              dotClass="bg-[var(--color-chart-4)]"
              label="Invested"
              value={fmtCompact(pulse.investedMinor)}
              pct={pulse.investedRatePct}
            />
            <AllocationLegendItem
              dotClass="bg-warning"
              label="Upcoming"
              value={fmtCompact(pulse.committedRemainingMinor)}
              pct={
                pulse.salaryMinor > 0
                  ? (pulse.committedRemainingMinor / pulse.salaryMinor) * 100
                  : null
              }
            />
            <AllocationLegendItem
              dotClass="bg-income"
              label="Free left"
              value={fmtCompact(pulse.freeToSpendMinor)}
              pct={
                pulse.salaryMinor > 0 ? (pulse.freeToSpendMinor / pulse.salaryMinor) * 100 : null
              }
            />
          </div>
        </div>
      </div>
    </BorderGlow>
  );
}

function AllocationLegendItem({
  dotClass,
  label,
  value,
  pct
}: Readonly<{
  dotClass: string;
  label: string;
  value: string;
  pct: number | null;
}>): ReactNode {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-line bg-surface-muted/40 px-3 py-2">
      <div className="flex items-center gap-1.5">
        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
        <span className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          {label}
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-1">
        <span className="tnum font-mono text-xs font-bold text-foreground">{value}</span>
        {pct !== null ? (
          <span className="tnum font-mono text-2xs text-foreground-muted">{Math.round(pct)}%</span>
        ) : null}
      </div>
    </div>
  );
}
