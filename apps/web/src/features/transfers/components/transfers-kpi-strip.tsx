"use client";

import { formatSignedCompactMinor, type TransferOverviewSummary } from "@treasury-ops/shared";
import { ArrowLeftRight, CreditCard, Landmark, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type TransfersKpiStripProps = Readonly<{
  summary: TransferOverviewSummary;
  rangeLabel: string;
}>;

export function TransfersKpiStrip({ summary, rangeLabel }: TransfersKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Total Moved Volume */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Moved ({rangeLabel})
          </span>
          <ArrowLeftRight className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.totalMovedMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-accent/12 px-2 py-0.5 font-mono text-2xs font-semibold text-accent">
              {summary.transferCount} {summary.transferCount === 1 ? "move" : "moves"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.transferCount > 0
              ? `Avg ${fmtCompact(summary.avgTransferMinor)} · ${summary.uniqueCorridorsCount} corridors`
              : `${summary.lifetimeTransferCount} lifetime paired transfers`}
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Card Repayments */}
      <SpotlightCard
        spotlightColor="var(--color-warning)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Card Repayments
          </span>
          <CreditCard className="h-4 w-4 text-warning" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.cardRepaymentsMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-warning/15 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
              {summary.cardRepaymentsCount} paid
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Transfers settling credit card dues
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Investment Sweeps */}
      <SpotlightCard
        spotlightColor="var(--color-chart-4)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Investments
          </span>
          <TrendingUp className="h-4 w-4 text-income" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-income">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.investmentsMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
              {summary.investmentsCount} sweeps
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Capital shifted into investment accounts
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Savings & Liquidity Sweeps */}
      <SpotlightCard
        spotlightColor="var(--color-chart-3)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Savings &amp; Cash
          </span>
          <Landmark className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.savingsSweepsMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-surface-muted px-2 py-0.5 font-mono text-2xs font-semibold text-foreground-muted">
              {summary.savingsSweepsCount} {summary.savingsSweepsCount === 1 ? "move" : "moves"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.largestTransferMinor > 0
              ? `Largest move: ${fmtCompact(summary.largestTransferMinor)}`
              : "Between bank, cash & wallets"}
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
