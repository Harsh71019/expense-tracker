"use client";

import { formatSignedCompactMinor, type AssetsOverviewSummary } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type AssetsKpiStripProps = Readonly<{
  summary: AssetsOverviewSummary;
}>;

export function AssetsKpiStrip({ summary }: AssetsKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const gainPositive = summary.unrealizedGainMinor >= 0;

  return (
    <section
      aria-label="Assets summary metrics"
      className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
    >
      <SpotlightCard spotlightColor="var(--color-accent)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Total Holdings
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.grossAssetsMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="mt-1.5 text-xs text-foreground-muted">
          {summary.activeCount} active ·{" "}
          {summary.staleCount > 0 ? `${summary.staleCount} stale (>30d)` : "all fresh"}
        </p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Invested Cost Basis
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.investedCostMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="mt-1.5 text-xs text-foreground-muted">
          Opening + funded capital (excl. loans)
        </p>
      </SpotlightCard>

      <SpotlightCard
        spotlightColor={gainPositive ? "var(--color-income)" : "var(--color-expense)"}
        className="p-5"
      >
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Unrealized P/L
        </p>
        <p
          className={`tnum mt-2 font-mono text-2xl font-bold tracking-tight ${
            gainPositive ? "text-income" : "text-expense"
          }`}
        >
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.unrealizedGainMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="tnum mt-1.5 text-xs text-foreground-muted">
          {summary.unrealizedGainPct !== null
            ? `${summary.unrealizedGainPct >= 0 ? "+" : ""}${summary.unrealizedGainPct.toFixed(1)}% vs cost`
            : "Add valuations to compute return"}
        </p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Total Net Worth
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.netWorthMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="tnum mt-1.5 text-xs text-foreground-muted">
          {privacyMode
            ? "Accounts + assets + debt given"
            : `${formatSignedCompactMinor(summary.accountsMinor)} bank · ${formatSignedCompactMinor(summary.receivablesMinor)} owed`}
        </p>
      </SpotlightCard>
    </section>
  );
}
