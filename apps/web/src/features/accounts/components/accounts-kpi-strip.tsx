"use client";

import {
  formatSignedCompactMinor,
  type AccountOverviewItem,
  type AccountsOverviewRange,
  type AccountsOverviewSummary
} from "@treasury-ops/shared";
import { Activity, ArrowDownLeft, ArrowUpRight, CreditCard, Droplets, Flame } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const RANGE_LABELS: Record<AccountsOverviewRange, string> = {
  "30d": "30-day flow",
  "90d": "90-day flow",
  "1y": "12-month flow"
};

type AccountsKpiStripProps = Readonly<{
  summary: AccountsOverviewSummary;
  range: AccountsOverviewRange;
  accounts: readonly AccountOverviewItem[];
}>;

export function AccountsKpiStrip({ summary, range, accounts }: AccountsKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const liquidSharePct =
    summary.totalAssetsMinor > 0
      ? Math.round((summary.liquidCashMinor / summary.totalAssetsMinor) * 100)
      : 0;

  const activeAccounts = accounts.filter((item) => !item.isArchived);
  const mostActive = activeAccounts.reduce<AccountOverviewItem | null>((best, candidate) => {
    if (best === null) return candidate;
    if (candidate.transactionCount > best.transactionCount) return candidate;
    if (
      candidate.transactionCount === best.transactionCount &&
      candidate.periodInflowMinor + candidate.periodOutflowMinor >
        best.periodInflowMinor + best.periodOutflowMinor
    ) {
      return candidate;
    }
    return best;
  }, null);

  const netPositive = summary.periodNetMinor >= 0;

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Liquid Cash */}
      <SpotlightCard
        spotlightColor="var(--color-income)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Liquid Cash
          </span>
          <Droplets className="h-4 w-4 text-income" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.liquidCashMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            {summary.totalAssetsMinor > 0 ? (
              <span className="tnum rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
                {liquidSharePct}% of assets
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Bank, cash &amp; wallets ready to spend
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Credit Card Dues */}
      <SpotlightCard
        spotlightColor="var(--color-expense)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Card Balances
          </span>
          <CreditCard className="h-4 w-4 text-expense" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p
              className={`tnum text-2xl font-bold tracking-tight ${
                summary.creditCardDebtMinor > 0 ? "text-expense" : "text-foreground"
              }`}
            >
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.creditCardDebtMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            {summary.unpaidCardBillsCount > 0 ? (
              <Link
                href="/bills"
                className="tnum rounded-full bg-warning/15 px-2 py-0.5 font-mono text-2xs font-semibold text-warning transition-opacity hover:opacity-80"
              >
                {summary.unpaidCardBillsCount}{" "}
                {summary.unpaidCardBillsCount === 1 ? "bill" : "bills"} due
              </Link>
            ) : (
              <span className="rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
                Bills clear
              </span>
            )}
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.unpaidCardBillsMinor > 0 ? (
              <>
                <strong className="tnum font-semibold text-foreground">
                  {fmtCompact(summary.unpaidCardBillsMinor)}
                </strong>{" "}
                remaining on open statements
              </>
            ) : (
              "No unpaid card statements"
            )}
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Period Net Cashflow */}
      <SpotlightCard
        spotlightColor={netPositive ? "var(--color-chart-2)" : "var(--color-expense)"}
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            {RANGE_LABELS[range]}
          </span>
          <Activity
            className={`h-4 w-4 ${netPositive ? "text-income" : "text-expense"}`}
            aria-hidden="true"
          />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p
              className={`tnum text-2xl font-bold tracking-tight ${
                summary.periodNetMinor > 0
                  ? "text-income"
                  : summary.periodNetMinor < 0
                    ? "text-expense"
                    : "text-foreground"
              }`}
            >
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={Math.abs(summary.periodNetMinor)}
                  format={(v) =>
                    `${summary.periodNetMinor > 0 ? "+" : summary.periodNetMinor < 0 ? "−" : ""}${formatSignedCompactMinor(Math.round(v))}`
                  }
                />
              )}
            </p>
          </div>
          <div className="mt-1.5 flex items-center gap-3 font-mono text-2xs text-foreground-muted">
            <span className="inline-flex items-center gap-0.5 text-income">
              <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
              {fmtCompact(summary.periodInflowMinor)}
            </span>
            <span className="inline-flex items-center gap-0.5 text-expense">
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              {fmtCompact(summary.periodOutflowMinor)}
            </span>
          </div>
        </div>
      </SpotlightCard>

      {/* 4. Most Active Account */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Most Active
          </span>
          <Flame className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        {mostActive !== null && mostActive.transactionCount > 0 ? (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <Link
                href={`/accounts/${mostActive.id}`}
                className="truncate text-lg font-bold tracking-tight text-foreground transition-colors hover:text-accent"
              >
                {mostActive.name}
              </Link>
              <span className="tnum shrink-0 rounded-full bg-accent/12 px-2 py-0.5 font-mono text-2xs font-semibold text-accent">
                {mostActive.transactionCount} {mostActive.transactionCount === 1 ? "txn" : "txns"}
              </span>
            </div>
            <p className="mt-1.5 text-2xs text-foreground-muted">
              Balance:{" "}
              <strong className="tnum font-semibold text-foreground">
                {fmtCompact(mostActive.balanceMinor)}
              </strong>
            </p>
          </div>
        ) : (
          <div>
            <p className="text-lg font-bold tracking-tight text-foreground">Quiet window</p>
            <p className="mt-1.5 text-2xs text-foreground-muted">
              No transactions posted in this period
            </p>
          </div>
        )}
      </SpotlightCard>
    </div>
  );
}
