"use client";

import {
  formatSignedCompactMinor,
  type CashflowForecastOverviewSummary
} from "@treasury-ops/shared";
import { ArrowDownRight, ArrowUpRight, Landmark, TrendingDown, Wallet } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { formatDay } from "../model/cashflow-view";

type CashflowKpiStripProps = Readonly<{
  summary: CashflowForecastOverviewSummary;
  horizonDays: number;
}>;

function compact(minor: number): string {
  return formatSignedCompactMinor(Math.round(minor));
}

function Amount({ minor }: Readonly<{ minor: number }>): ReactNode {
  const { privacyMode } = usePrivacy();
  if (privacyMode) return "₹ ••••";
  return <CountUp value={minor} format={compact} />;
}

function KpiLabel({
  children,
  icon
}: Readonly<{ children: ReactNode; icon: ReactNode }>): ReactNode {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
        {children}
      </span>
      {icon}
    </div>
  );
}

export function CashflowKpiStrip({ summary, horizonDays }: CashflowKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const deltaPositive = summary.netDeltaMinor >= 0;
  const endNegative = summary.projectedEndMinor < 0;
  const lowestNegative = summary.lowestBalance.baseMinor < 0;

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <KpiLabel icon={<Wallet className="h-4 w-4 text-accent" aria-hidden="true" />}>
          Starting cash
        </KpiLabel>
        <div>
          <p className="tnum text-2xl font-bold tracking-tight text-foreground">
            <Amount minor={summary.startingCashMinor} />
          </p>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Liquid balance · excludes cards and investments
          </p>
        </div>
      </SpotlightCard>

      <SpotlightCard
        spotlightColor={endNegative ? "var(--color-expense)" : "var(--color-income)"}
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <KpiLabel icon={<Landmark className="h-4 w-4 text-chart-1" aria-hidden="true" />}>
          Projected end · {horizonDays}d
        </KpiLabel>
        <div>
          <p
            className={`tnum text-2xl font-bold tracking-tight ${
              endNegative ? "text-expense" : "text-foreground"
            }`}
          >
            <Amount minor={summary.projectedEndMinor} />
          </p>
          <p className="mt-1.5 text-2xs text-foreground-muted">Point estimate at window end</p>
        </div>
      </SpotlightCard>

      <SpotlightCard
        spotlightColor={lowestNegative ? "var(--color-expense)" : "var(--color-warning)"}
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <KpiLabel icon={<TrendingDown className="h-4 w-4 text-warning" aria-hidden="true" />}>
          Lowest point
        </KpiLabel>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p
              className={`tnum text-2xl font-bold tracking-tight ${
                lowestNegative ? "text-expense" : "text-foreground"
              }`}
            >
              <Amount minor={summary.lowestBalance.baseMinor} />
            </p>
            <span className="tnum rounded-full bg-warning/12 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
              {formatDay(summary.lowestBalance.date)}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Conservative floor{" "}
            <span
              className={`tnum font-mono font-semibold ${
                summary.lowestBalance.lowerMinor < 0 ? "text-expense" : "text-foreground"
              }`}
            >
              {privacyMode ? "₹ ••••" : compact(summary.lowestBalance.lowerMinor)}
            </span>
          </p>
        </div>
      </SpotlightCard>

      <SpotlightCard
        spotlightColor={deltaPositive ? "var(--color-income)" : "var(--color-expense)"}
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <KpiLabel
          icon={
            deltaPositive ? (
              <ArrowUpRight className="h-4 w-4 text-income" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="h-4 w-4 text-expense" aria-hidden="true" />
            )
          }
        >
          Net change
        </KpiLabel>
        <div>
          <p
            className={`tnum text-2xl font-bold tracking-tight ${
              deltaPositive ? "text-income" : "text-expense"
            }`}
          >
            <Amount minor={summary.netDeltaMinor} />
          </p>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Scheduled{" "}
            <span className="tnum font-mono text-income">
              {privacyMode ? "••" : `+${compact(summary.scheduledInflowMinor)}`}
            </span>{" "}
            /{" "}
            <span className="tnum font-mono text-expense">
              {privacyMode ? "••" : `−${compact(summary.scheduledOutflowMinor)}`}
            </span>
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
