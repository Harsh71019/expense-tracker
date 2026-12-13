"use client";

import type { MonthlyReport, ReportsOverview } from "@treasury-ops/shared";
import { Download } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { BorderGlow } from "@/components/bits";
import { useAccounts } from "@/features/accounts";

import { useMonthlyRollup } from "../hooks/use-monthly-rollup";
import { useReportsOverview } from "../hooks/use-reports-overview";
import { currentMonthInIndia, recentMonths, shiftMonth } from "../model/month";
import { AccountFlowPanel } from "./account-flow-panel";
import { CategoryBreakdownPanel } from "./category-breakdown-panel";
import { MonthSelector } from "./month-selector";
import { ReportEmptyState } from "./report-empty-state";
import { ReportTotals } from "./report-totals";
import { ReportVarianceChart } from "./report-variance-chart";
import { SpendByCategoryPanel } from "./spend-by-category-panel";

const MONTH_CHIP_COUNT = 8;

const computedAtFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata"
});

type ReportPageProps = Readonly<{
  initialMonth: string;
  initialRollup: MonthlyReport | null;
  initialOverview?: ReportsOverview | null | undefined;
}>;

export function ReportPage({
  initialMonth,
  initialRollup,
  initialOverview
}: ReportPageProps): ReactNode {
  const router = useRouter();
  const [month, setMonth] = useState(initialMonth);
  const overviewQuery = useReportsOverview(
    month,
    month === initialMonth ? initialOverview : undefined
  );
  const rollupQuery = useMonthlyRollup(month, month === initialMonth ? initialRollup : undefined);
  const accounts = useAccounts();

  const today = currentMonthInIndia();
  const months = recentMonths(today, MONTH_CHIP_COUNT);
  const overview = overviewQuery.data ?? (month === initialMonth ? initialOverview : undefined);
  const rollup = overview?.report ?? rollupQuery.data;

  function selectMonth(nextMonth: string): void {
    setMonth(nextMonth);
    router.replace(`/reports?month=${encodeURIComponent(nextMonth)}`, { scroll: false });
  }

  return (
    <section className="space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Overview / Reports
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Monthly report
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/export"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/50 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:text-accent"
            >
              <Download className="h-3.5 w-3.5 text-accent" />
              Export CSV
            </Link>
            <Link
              href="/budgets"
              className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface-muted/50 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Monthly budgets
            </Link>
          </div>
        </div>
      </BorderGlow>

      <Link
        href="/spending-warnings"
        className="glass-card flex min-h-11 items-center justify-between gap-3 rounded-2xl px-4 py-3.5 transition-colors duration-150 hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:hidden"
      >
        <span>
          <span className="block text-sm font-semibold text-foreground">Spending patterns</span>
          <span className="block text-xs text-foreground-muted">
            See unusual spending patterns worth a look
          </span>
        </span>
        <span aria-hidden="true" className="text-accent">
          →
        </span>
      </Link>

      <div>
        <MonthSelector
          months={months}
          selected={month}
          canGoNext={month < today}
          onSelect={selectMonth}
          onPrev={() => selectMonth(shiftMonth(month, -1))}
          onNext={() => selectMonth(shiftMonth(month, 1))}
        />

        {rollup === undefined && (rollupQuery.isLoading || overviewQuery.isLoading) ? (
          <p className="py-16 text-center text-sm text-foreground-muted">Loading…</p>
        ) : rollup === null || rollup === undefined ? (
          <ReportEmptyState month={month} isInProgress={month >= today} />
        ) : (
          <div className="space-y-5">
            <p className="font-mono text-xs text-foreground-muted">
              Computed {computedAtFormatter.format(rollup.computedAt)} · this is a cached rollup,
              not recalculated live
            </p>
            <ReportTotals rollup={rollup} deltas={overview?.deltas} />
            {overview != null ? <ReportVarianceChart overview={overview} /> : null}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
              <SpendByCategoryPanel rollup={rollup} />
              <div className="flex flex-col gap-6">
                <CategoryBreakdownPanel rollup={rollup} />
                <AccountFlowPanel rollup={rollup} accounts={accounts.data ?? []} />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
