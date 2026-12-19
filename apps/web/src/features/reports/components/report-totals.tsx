"use client";

import {
  formatSignedCompactMinor,
  type MonthlyRollup,
  type ReportDeltas
} from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Money, SignedMoney } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";

export function ReportTotals({
  rollup,
  deltas
}: Readonly<{ rollup: MonthlyRollup; deltas?: ReportDeltas | undefined }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const formatDelta = (minor: number): string =>
    privacyMode ? "••••" : formatSignedCompactMinor(minor);
  const savings = rollup.totalIncomeMinor - rollup.totalConsumptionMinor;
  const consumptionTxns = rollup.consumptionByCategory.reduce(
    (sum, category) => sum + category.txnCount,
    0
  );
  const savingsRatePct =
    deltas?.savingsRateBps !== null && deltas?.savingsRateBps !== undefined
      ? (deltas.savingsRateBps / 100).toFixed(1)
      : rollup.totalIncomeMinor > 0
        ? ((savings / rollup.totalIncomeMinor) * 100).toFixed(1)
        : null;

  return (
    <div className="mb-5.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
      <SpotlightCard spotlightColor="var(--color-expense)" className="px-5 py-4.5">
        <p className="font-mono text-2xs font-bold tracking-[1.2px] text-foreground-muted">
          CONSUMPTION
        </p>
        <div className="mt-2.5">
          <Money minor={rollup.totalConsumptionMinor} size="lg" />
        </div>
        <p className="tnum mt-1.5 text-xs font-medium text-foreground-muted">
          {consumptionTxns} transaction{consumptionTxns === 1 ? "" : "s"}
          {deltas !== undefined ? ` · ${formatDelta(deltas.consumptionDeltaMinor)} MoM` : ""}
        </p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-accent)" className="px-5 py-4.5">
        <p className="font-mono text-2xs font-bold tracking-[1.2px] text-foreground-muted">
          ASSET FUNDING
        </p>
        <div className="mt-2.5">
          <Money minor={rollup.totalAssetFundingMinor} size="lg" />
        </div>
        <p className="tnum mt-1.5 text-xs font-medium text-foreground-muted">
          {deltas !== undefined
            ? `${formatDelta(deltas.assetFundingDeltaMinor)} vs prev month`
            : "Moved into assets"}
        </p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-chart-4)" className="px-5 py-4.5">
        <p className="font-mono text-2xs font-bold tracking-[1.2px] text-foreground-muted">
          CASH OUT
        </p>
        <div className="mt-2.5">
          <Money minor={rollup.totalCashOutflowMinor} size="lg" />
        </div>
        <p className="mt-1.5 text-xs font-medium text-foreground-muted">All account outflows</p>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-income)" className="px-5 py-4.5">
        <p className="font-mono text-2xs font-bold tracking-[1.2px] text-foreground-muted">
          RECEIVED
        </p>
        <div className="mt-2.5">
          <Money minor={rollup.totalIncomeMinor} variant="income" size="lg" />
        </div>
        {deltas !== undefined ? (
          <p className="tnum mt-1.5 text-xs font-medium text-foreground-muted">
            {formatDelta(deltas.incomeDeltaMinor)} vs prev month
          </p>
        ) : null}
      </SpotlightCard>

      <SpotlightCard
        spotlightColor={savings >= 0 ? "var(--color-income)" : "var(--color-expense)"}
        className="px-5 py-4.5"
      >
        <p className="font-mono text-2xs font-bold tracking-[1.2px] text-foreground-muted">
          SAVINGS
        </p>
        <div className="mt-2.5">
          <SignedMoney minor={savings} size="lg" />
        </div>
        <p className="tnum mt-1.5 text-xs font-medium text-foreground-muted">
          {deltas !== undefined && savingsRatePct !== null
            ? `${savingsRatePct}% rate · ${savings >= 0 ? "after consumption" : "consumption exceeded income"}`
            : savings >= 0
              ? "after consumption"
              : "consumption exceeded income"}
        </p>
      </SpotlightCard>
    </div>
  );
}
