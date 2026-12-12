"use client";

import {
  formatSignedCompactMinor,
  type BudgetPage,
  type CashflowResponse,
  type DashboardInvestments,
  type DashboardStats,
  type EssentialBurnResponse,
  type FinancialDiagnostic,
  type MonthlySpending,
  type RecurringForecast,
  type SafetyEvaluation,
  type SpendMix,
  type TopSpendingItem
} from "@treasury-ops/shared";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BlurText, ShinyText, SpotlightCard } from "@/components/bits";
import { BudgetDashboardPanel } from "@/features/budgets";
import { DataReadinessPanel } from "@/features/financial-profile";
import { EssentialBurnCard, SafetyStatusPanel } from "@/features/financial-safety";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { useInvestments } from "../hooks/use-investments";
import { useMonthlySpending } from "../hooks/use-monthly-spending";
import { useStats } from "../hooks/use-stats";
import { DEFAULT_CASHFLOW_RANGE, DEFAULT_PANEL_RANGE } from "../model/defaults";
import { CashFlowPanel } from "./cash-flow-panel";
import { InvestmentsPanel } from "./investments-panel";
import { MonthlySpendingPanel } from "./monthly-spending-panel";
import { RecurringPanel } from "./recurring-panel";
import { SpendMixPanel } from "./spend-mix-panel";
import { StatCards } from "./stat-cards";
import { TopSpendingPanel } from "./top-spending-panel";

type DashboardOverviewProps = Readonly<{
  initialStats: DashboardStats | null;
  initialMonthlySpending: MonthlySpending | null;
  initialCashflow: CashflowResponse;
  initialSpendMix: SpendMix;
  initialTopSpending: TopSpendingItem[];
  initialRecurringForecast: RecurringForecast;
  initialInvestments: DashboardInvestments;
  initialBudgets: BudgetPage | null;
  initialDiagnostic?: FinancialDiagnostic | null;
  initialEssentialBurn?: EssentialBurnResponse | null;
  initialSafetyEvaluation?: SafetyEvaluation | null;
}>;

export function DashboardOverview({
  initialStats,
  initialMonthlySpending,
  initialCashflow,
  initialSpendMix,
  initialTopSpending,
  initialRecurringForecast,
  initialInvestments,
  initialBudgets,
  initialDiagnostic = null,
  initialEssentialBurn = null,
  initialSafetyEvaluation = null
}: DashboardOverviewProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const statsQuery = useStats(initialStats);
  const monthlySpendingQuery = useMonthlySpending(initialMonthlySpending);
  const investmentsQuery = useInvestments(initialInvestments);
  const stats = statsQuery.data ?? initialStats;
  const monthlySpending = monthlySpendingQuery.data ?? initialMonthlySpending;
  const investments = investmentsQuery.data ?? initialInvestments;

  const statusLine =
    stats === null
      ? "Live cash flow, spending distribution, and upcoming commitments"
      : privacyMode
        ? `${stats.period} · Privacy mode active`
        : stats.savingsRate.valuePct !== null
          ? `${formatSignedCompactMinor(stats.spent.valueMinor)} spent in ${stats.period} · ${Math.round(stats.savingsRate.valuePct)}% savings rate`
          : `${formatSignedCompactMinor(stats.spent.valueMinor)} spent in ${stats.period}`;

  return (
    <section className="flex flex-col gap-6 pt-4">
      {/* Editorial Hero inspired by commute-tracker */}
      <header className="grid gap-6 pb-2 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            <BlurText text="Financial overview" />
          </h1>
          <div className="mt-4 flex items-center gap-3">
            <span className="live-dot text-income" aria-hidden="true" />
            <ShinyText text={statusLine} className="text-lg font-medium sm:text-xl" />
          </div>
          <p className="mt-1.5 text-sm text-foreground-muted">
            Live cash flow, spending distribution, and upcoming commitments.
          </p>
        </div>

        <SpotlightCard
          spotlightColor="var(--color-chart-1)"
          className="flex items-center justify-between gap-4 p-4 sm:p-5"
        >
          <div className="min-w-0">
            <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Quick jump
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              Explore full ledger or monthly breakdown
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-elevated px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50"
            >
              Ledger
              <ArrowUpRight className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
            </Link>
            <Link
              href="/reports"
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted/70 px-3.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:text-foreground"
            >
              Reports
            </Link>
          </div>
        </SpotlightCard>
      </header>

      <SafetyStatusPanel initialData={initialSafetyEvaluation} />

      <DataReadinessPanel
        initialDiagnostic={initialDiagnostic}
        showAction={!initialSafetyEvaluation || initialSafetyEvaluation.nextAction === "none"}
      />

      <EssentialBurnCard initialData={initialEssentialBurn} />

      {stats === null ? null : <StatCards stats={stats} />}

      {monthlySpending === null ? null : <MonthlySpendingPanel spending={monthlySpending} />}

      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <CashFlowPanel initialCashflow={initialCashflow} initialRange={DEFAULT_CASHFLOW_RANGE} />
        <SpendMixPanel initialSpendMix={initialSpendMix} initialRange={DEFAULT_PANEL_RANGE} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <TopSpendingPanel initialItems={initialTopSpending} initialRange={DEFAULT_PANEL_RANGE} />
        <RecurringPanel
          initialForecast={initialRecurringForecast}
          initialRange={DEFAULT_PANEL_RANGE}
        />
      </div>

      <BudgetDashboardPanel page={initialBudgets} />

      <InvestmentsPanel investments={investments} />
    </section>
  );
}
