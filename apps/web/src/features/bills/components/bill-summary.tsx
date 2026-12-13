"use client";

import { formatSignedCompactMinor, type BillDetail } from "@treasury-ops/shared";
import { CalendarClock, CheckCircle2, FileCheck2, Receipt } from "lucide-react";
import type { ReactNode } from "react";

import { CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { billProgress, dueLabel, formatBillDate } from "../model/bill-presentation";

export function BillSummary({ detail }: Readonly<{ detail: BillDetail }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const progress = billProgress(detail.bill);
  const { stats, unresolved, extraTransactions } = detail.reconciliation;
  const statement = detail.activeStatement;

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Statement Total */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={260}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Statement Total
          </span>
          <Receipt className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          <p className="tnum text-2xl font-bold tracking-tight text-foreground">
            {privacyMode ? (
              "₹ ••••"
            ) : (
              <CountUp
                value={detail.bill.amountDueMinor}
                format={(v) => formatSignedCompactMinor(Math.round(v))}
              />
            )}
          </p>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Cycle {formatBillDate(detail.bill.cycleStart)} – {formatBillDate(detail.bill.cycleEnd)}
          </p>
        </div>
      </SpotlightCard>

      {/* 2. Paid */}
      <SpotlightCard
        spotlightColor="var(--color-income)"
        spotlightSize={260}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Paid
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
                  value={detail.bill.paidMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-income/12 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
              {progress}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`${progress}% of bill paid`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted"
          >
            <div className="h-full rounded-full bg-income" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </SpotlightCard>

      {/* 3. Remaining */}
      <SpotlightCard
        spotlightColor={
          detail.bill.remainingMinor === 0 ? "var(--color-income)" : "var(--color-warning)"
        }
        spotlightSize={260}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Remaining
          </span>
          <CalendarClock
            className={`h-4 w-4 ${
              detail.bill.remainingMinor === 0 ? "text-income" : "text-warning"
            }`}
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
                  value={detail.bill.remainingMinor}
                  format={(v) => formatSignedCompactMinor(Math.round(v))}
                />
              )}
            </p>
            <span className="tnum rounded-full bg-surface-muted px-2 py-0.5 font-mono text-2xs font-semibold text-foreground-muted">
              {dueLabel(detail.bill)}
            </span>
          </div>
          <p className="mt-1.5 text-2xs text-foreground-muted">
            Due {formatBillDate(detail.bill.dueDate)} ·{" "}
            {fmtCompact(detail.bill.amountDueMinor - detail.bill.paidMinor)} left
          </p>
        </div>
      </SpotlightCard>

      {/* 4. Statement Match & Variance */}
      <SpotlightCard
        spotlightColor={
          detail.bill.reconciliationStatus === "reconciled"
            ? "var(--color-income)"
            : unresolved > 0
              ? "var(--color-expense)"
              : "var(--color-chart-4)"
        }
        spotlightSize={260}
        className="flex flex-col justify-between gap-3 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Statement Match
          </span>
          <FileCheck2 className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        <div>
          {statement === undefined ? (
            <>
              <p className="text-lg font-bold tracking-tight text-foreground">Awaiting CSV</p>
              <p className="mt-1.5 text-2xs text-foreground-muted">
                Upload issuer statement to verify rows
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="tnum text-2xl font-bold tracking-tight text-foreground">
                  {stats.matched}/{stats.total}
                </p>
                <span
                  className={`tnum rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${
                    unresolved > 0 ? "bg-warning/15 text-warning" : "bg-income/12 text-income"
                  }`}
                >
                  {unresolved > 0 ? `${unresolved} unresolved` : "Matched"}
                </span>
              </div>
              <p className="mt-1.5 text-2xs text-foreground-muted">
                {stats.acknowledged} ack · {extraTransactions.length} extra ledger
              </p>
            </>
          )}
        </div>
      </SpotlightCard>
    </div>
  );
}
