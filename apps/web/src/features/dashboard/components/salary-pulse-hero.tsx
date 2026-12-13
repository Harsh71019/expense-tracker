"use client";

import { formatMinor, formatSignedCompactMinor, type SalaryPulse } from "@treasury-ops/shared";
import {
  ArrowDownRight,
  ArrowUpRight,
  PiggyBank,
  Settings,
  TrendingUp,
  Wallet
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BorderGlow, CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type SalaryPulseHeroProps = Readonly<{
  pulse: SalaryPulse;
}>;

function DeltaBadge({
  deltaPct,
  invertGood = false
}: Readonly<{ deltaPct: number | null; invertGood?: boolean }>): ReactNode {
  if (deltaPct === null) return null;
  const rounded = Math.round(deltaPct);
  const isPositive = rounded > 0;
  const isGood = invertGood ? !isPositive : isPositive;
  const colorClass =
    rounded === 0
      ? "bg-surface-muted text-foreground-muted"
      : isGood
        ? "bg-income/12 text-income"
        : "bg-expense/12 text-expense";
  const Icon = rounded >= 0 ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={`tnum inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${colorClass}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {rounded > 0 ? `+${rounded}%` : `${rounded}%`}
    </span>
  );
}

function clampPct(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(100, value);
}

export function SalaryPulseHero({ pulse }: SalaryPulseHeroProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmt = (minor: number): string => (privacyMode ? "₹ ••••••" : formatMinor(minor));
  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const base =
    pulse.salaryMinor > 0 ? pulse.salaryMinor : Math.max(1, pulse.spentMinor + pulse.investedMinor);
  const spentWidth = clampPct((pulse.spentMinor / base) * 100);
  const investedWidth = clampPct((pulse.investedMinor / base) * 100);
  const committedWidth = clampPct(
    (Math.min(pulse.committedRemainingMinor, Math.max(0, pulse.leftOfSalaryMinor)) / base) * 100
  );
  const freeWidth = clampPct(100 - spentWidth - investedWidth - committedWidth);

  const salaryLabel =
    pulse.salarySource === "configured"
      ? "Net monthly salary"
      : pulse.salarySource === "actual_income"
        ? "Income received this month"
        : "No salary configured yet";

  return (
    <BorderGlow glowColor="var(--color-chart-2)">
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.15fr_1fr] lg:items-stretch">
        {/* Left: Salary Allocation Breakdown */}
        <div className="flex flex-col justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
                Monthly Salary Pulse
              </p>
              {pulse.salarySource === "none" ? (
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-elevated px-2.5 py-1 text-2xs font-semibold text-foreground transition-colors hover:border-accent"
                >
                  <Settings className="h-3 w-3" aria-hidden="true" />
                  Set salary
                </Link>
              ) : (
                <span className="font-mono text-2xs text-foreground-muted">
                  {salaryLabel}:{" "}
                  <strong className="tnum font-semibold text-foreground">
                    {fmt(pulse.salaryMinor)}
                  </strong>
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="tnum text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {privacyMode ? (
                  "₹ ••••••"
                ) : (
                  <CountUp
                    value={pulse.leftOfSalaryMinor}
                    format={(value) => formatMinor(Math.round(value))}
                  />
                )}
              </span>
              <span className="text-sm font-medium text-foreground-muted">
                left of current salary
              </span>
            </div>

            <p className="mt-1.5 text-sm text-foreground-muted">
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

        {/* Right: 4 Tight KPI Stat Tiles */}
        <div className="grid grid-cols-2 gap-3">
          <KpiTile
            label="Salary Saved"
            icon={<PiggyBank className="h-4 w-4 text-income" aria-hidden="true" />}
            value={fmtCompact(pulse.savedMinor)}
            rawMinor={pulse.savedMinor}
            privacyMode={privacyMode}
            sub={
              pulse.savingsRatePct !== null
                ? `${Math.round(pulse.savingsRatePct)}% savings rate`
                : "Set salary for rate"
            }
            delta={<DeltaBadge deltaPct={pulse.deltas.savedDeltaPct} />}
            spotlightColor="var(--color-income)"
          />
          <KpiTile
            label="Invested"
            icon={<TrendingUp className="h-4 w-4 text-[var(--color-chart-4)]" aria-hidden="true" />}
            value={fmtCompact(pulse.investedMinor)}
            rawMinor={pulse.investedMinor}
            privacyMode={privacyMode}
            sub={
              pulse.investedRatePct !== null
                ? `${Math.round(pulse.investedRatePct)}% of salary`
                : "Asset fundings"
            }
            delta={<DeltaBadge deltaPct={pulse.deltas.investedDeltaPct} />}
            spotlightColor="var(--color-chart-4)"
          />
          <KpiTile
            label="Spent This Month"
            icon={<Wallet className="h-4 w-4 text-expense" aria-hidden="true" />}
            value={fmtCompact(pulse.spentMinor)}
            rawMinor={pulse.spentMinor}
            privacyMode={privacyMode}
            sub={
              pulse.spentRatePct !== null
                ? `${Math.round(pulse.spentRatePct)}% of salary`
                : "Consumption spend"
            }
            delta={<DeltaBadge deltaPct={pulse.deltas.spentDeltaPct} invertGood />}
            spotlightColor="var(--color-expense)"
          />
          <KpiTile
            label="Free to Spend"
            icon={<Wallet className="h-4 w-4 text-accent" aria-hidden="true" />}
            value={fmtCompact(pulse.freeToSpendMinor)}
            rawMinor={pulse.freeToSpendMinor}
            privacyMode={privacyMode}
            sub={
              pulse.daysRemaining > 0
                ? `${fmtCompact(pulse.dailySafeSpendMinor)}/day left`
                : "After bills & SIPs"
            }
            delta={null}
            spotlightColor="var(--color-accent)"
          />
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

function KpiTile({
  label,
  icon,
  value,
  rawMinor,
  privacyMode,
  sub,
  delta,
  spotlightColor
}: Readonly<{
  label: string;
  icon: ReactNode;
  value: string;
  rawMinor: number;
  privacyMode: boolean;
  sub: string;
  delta: ReactNode;
  spotlightColor: string;
}>): ReactNode {
  return (
    <SpotlightCard
      spotlightColor={spotlightColor}
      spotlightSize={260}
      className="flex flex-col justify-between gap-3 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-2xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
          {label}
        </span>
        {icon}
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="tnum text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {privacyMode ? (
              value
            ) : (
              <CountUp value={rawMinor} format={(v) => formatSignedCompactMinor(Math.round(v))} />
            )}
          </p>
          {delta}
        </div>
        <p className="mt-1 truncate text-xs text-foreground-muted">{sub}</p>
      </div>
    </SpotlightCard>
  );
}
