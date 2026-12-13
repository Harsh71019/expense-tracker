"use client";

import { formatSignedCompactMinor, type GoalsOverviewSummary } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type GoalsKpiStripProps = Readonly<{
  summary: GoalsOverviewSummary;
}>;

export function GoalsKpiStrip({ summary }: GoalsKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const totalTracked = summary.onTrackCount + summary.atRiskCount;
  const onTrackRatio =
    totalTracked > 0 ? Math.round((summary.onTrackCount / totalTracked) * 100) : 100;

  return (
    <section
      aria-label="Goals summary metrics"
      className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
    >
      <SpotlightCard spotlightColor="var(--color-income)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Total Saved
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-income">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.totalSavedMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="tnum mt-1.5 text-xs text-foreground-muted">
          {summary.overallProgressPct.toFixed(1)}% of{" "}
          {privacyMode ? "••••" : formatSignedCompactMinor(summary.totalTargetMinor)} target
        </p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Target Remaining
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.totalRemainingMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="mt-1.5 text-xs text-foreground-muted">
          {summary.activeCount} active · {summary.achievedCount} achieved
        </p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-accent)" className="p-5">
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          Monthly Allocation
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          {privacyMode ? (
            "₹ ••••••"
          ) : (
            <CountUp
              value={summary.monthlyAllocationMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          )}
        </p>
        <p className="tnum mt-1.5 text-xs text-foreground-muted">
          Free surplus: {privacyMode ? "••••" : formatSignedCompactMinor(summary.freeSurplusMinor)}
          /mo
        </p>
      </SpotlightCard>

      <SpotlightCard
        spotlightColor={summary.atRiskCount > 0 ? "var(--color-warning)" : "var(--color-income)"}
        className="p-5"
      >
        <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          On-Track Ratio
        </p>
        <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
          <CountUp value={onTrackRatio} format={(v: number) => `${Math.round(v)}%`} />
        </p>
        <p className="mt-1.5 text-xs text-foreground-muted">
          {summary.onTrackCount} on track · {summary.atRiskCount} need boost
        </p>
      </SpotlightCard>
    </section>
  );
}
