"use client";

import { formatSignedCompactMinor, type BillsOverviewSummary } from "@treasury-ops/shared";
import { CalendarClock, CheckCircle2, CreditCard, Receipt } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type BillKpiStripProps = Readonly<{
  summary: BillsOverviewSummary;
}>;

const SHORT_DATE = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata"
});

export function BillKpiStrip({ summary }: BillKpiStripProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Total Due */}
      <SpotlightCard
        spotlightColor={summary.overdueCount > 0 ? "var(--color-expense)" : "var(--color-warning)"}
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Total Due
          </span>
          <Receipt
            className={`h-4 w-4 ${summary.overdueCount > 0 ? "text-expense" : "text-warning"}`}
            aria-hidden="true"
          />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.totalDueMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            {summary.overdueCount > 0 ? (
              <span className="tnum rounded-full bg-expense/15 px-2 py-0.5 font-mono text-2xs font-semibold text-expense">
                {summary.overdueCount} overdue
              </span>
            ) : (
              <span className="tnum rounded-full bg-warning/15 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
                {summary.unpaidBillsCount} open
              </span>
            )}
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.nextDueDate !== null
              ? `Next due ${SHORT_DATE.format(summary.nextDueDate)}${summary.nextDueAccountName !== null ? ` · ${summary.nextDueAccountName}` : ""}`
              : "No unpaid statement bills"}
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Paid This Month */}
      <SpotlightCard
        spotlightColor="var(--color-income)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Paid This Month
          </span>
          <CheckCircle2 className="h-4 w-4 text-income" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-income">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.paidThisMonthMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
              {summary.paidThisMonthCount}{" "}
              {summary.paidThisMonthCount === 1 ? "payment" : "payments"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Settled against card bills this IST month
          </p>
        </div>
      </SpotlightCard>

      {/* 3. Unbilled Cycle / Upcoming Statement */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Upcoming Statement
          </span>
          <CreditCard className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              {privacyMode ? (
                "₹ ••••"
              ) : (
                <CountUp
                  value={summary.upcomingStatementBalanceMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-accent/12 px-2 py-0.5 font-mono text-2xs font-semibold text-accent">
              {summary.activeCardCount} {summary.activeCardCount === 1 ? "card" : "cards"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Unbilled spend · {fmtCompact(summary.totalCardDebtMinor)} total card debt
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Reconciliation Rate */}
      <SpotlightCard
        spotlightColor={
          summary.unreconciledCount > 0 ? "var(--color-chart-4)" : "var(--color-income)"
        }
        spotlightSize={280}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Reconciliation Rate
          </span>
          <CalendarClock className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="tnum text-2xl font-bold tracking-tight text-foreground">
              <CountUp value={summary.reconciliationRatePct} format={(v) => `${Math.round(v)}%`} />
            </p>
            <span
              className={`tnum rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${
                summary.unreconciledCount > 0
                  ? "bg-warning/15 text-warning"
                  : "bg-income/12 text-income"
              }`}
            >
              {summary.unreconciledCount > 0
                ? `${summary.unreconciledCount} awaiting`
                : "All verified"}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            {summary.reconciledCount} of {summary.totalBillsCount} statements reconciled
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
