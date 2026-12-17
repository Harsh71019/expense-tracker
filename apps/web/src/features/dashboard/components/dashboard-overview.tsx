"use client";

import type {
  CardsOverview,
  InvestmentPulse,
  Month,
  MonthlyPace,
  RecentActivityItem,
  RecurringForecast,
  SalaryPulse,
  SpendMix,
  SpendingQuotesResponse,
  TopSpendingItem
} from "@treasury-ops/shared";
import { ChevronLeft, ChevronRight, Compass, ShieldCheck, Trophy } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { useCardsOverview } from "../hooks/use-cards-overview";
import { useInvestmentPulse } from "../hooks/use-investment-pulse";
import { useMonthlyPace } from "../hooks/use-monthly-pace";
import { useRecentActivity } from "../hooks/use-recent-activity";
import { useSalaryPulse } from "../hooks/use-salary-pulse";
import { useSpendingQuotes } from "../hooks/use-spending-quotes";
import { ActivityCommitmentsPanel } from "./activity-commitments-panel";
import { CardsPulsePanel } from "./cards-pulse-panel";
import { InvestmentPulsePanel } from "./investment-pulse-panel";
import { MonthBreakdownPanel } from "./month-breakdown-panel";
import { MonthlyPacePanel } from "./monthly-pace-panel";
import { SalaryAccountabilityCards } from "./salary-accountability-cards";
import { SalaryPulseHero } from "./salary-pulse-hero";
import { SpendingQuotesPanel } from "./spending-quotes-panel";

function shiftMonth(month: Month, delta: number): Month {
  const [yPart, mPart] = month.split("-");
  const date = new Date(Date.UTC(Number(yPart), Number(mPart) - 1 + delta, 1));
  const year = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${m}`;
}

function formatMonthHeading(month: Month): string {
  const [yPart, mPart] = month.split("-");
  const date = new Date(Date.UTC(Number(yPart), Number(mPart) - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(date);
}

export type DashboardOverviewProps = Readonly<{
  initialPeriod: Month;
  initialSalaryPulse: SalaryPulse | null;
  initialCardsOverview: CardsOverview | null;
  initialMonthlyPace: MonthlyPace | null;
  initialInvestmentPulse: InvestmentPulse | null;
  initialSpendMix: SpendMix;
  initialTopSpending: TopSpendingItem[];
  initialRecurringForecast: RecurringForecast;
  initialRecentActivity: RecentActivityItem[];
  initialSpendingQuotes?: SpendingQuotesResponse | null;
}>;

export function DashboardOverview({
  initialPeriod,
  initialSalaryPulse,
  initialCardsOverview,
  initialMonthlyPace,
  initialInvestmentPulse,
  initialSpendMix,
  initialTopSpending,
  initialRecurringForecast,
  initialRecentActivity,
  initialSpendingQuotes = null
}: DashboardOverviewProps): ReactNode {
  const [period, setPeriod] = useState<Month>(initialPeriod);
  const isCurrentMonth = period === initialPeriod;

  const salaryPulseQuery = useSalaryPulse(period, initialSalaryPulse);
  const cardsOverviewQuery = useCardsOverview(period, initialCardsOverview);
  const monthlyPaceQuery = useMonthlyPace(period, initialMonthlyPace);
  const investmentPulseQuery = useInvestmentPulse(period, initialInvestmentPulse);
  const recentActivityQuery = useRecentActivity(8, initialRecentActivity);
  const spendingQuotesQuery = useSpendingQuotes(period, initialSpendingQuotes);

  const salaryPulse = salaryPulseQuery.data ?? (isCurrentMonth ? initialSalaryPulse : null);
  const cardsOverview = cardsOverviewQuery.data ?? (isCurrentMonth ? initialCardsOverview : null);
  const monthlyPace = monthlyPaceQuery.data ?? (isCurrentMonth ? initialMonthlyPace : null);
  const investmentPulse =
    investmentPulseQuery.data ?? (isCurrentMonth ? initialInvestmentPulse : null);
  const recentActivity = recentActivityQuery.data ?? initialRecentActivity;
  const spendingQuotes =
    spendingQuotesQuery.data ?? (isCurrentMonth ? initialSpendingQuotes : null);

  return (
    <section className="flex flex-col gap-6 pt-2">
      {/* Compact Top Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-full border border-line bg-panel px-1.5 py-1 shadow-sm backdrop-blur-md">
            <button
              type="button"
              onClick={() => setPeriod((current) => shiftMonth(current, -1))}
              aria-label="Previous month"
              className="grid h-9 w-9 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <h1 className="min-w-[126px] px-2 text-center text-sm font-semibold tracking-tight text-foreground sm:min-w-[136px] sm:text-base">
              {formatMonthHeading(period)}
            </h1>
            <button
              type="button"
              onClick={() => setPeriod((current) => shiftMonth(current, 1))}
              disabled={isCurrentMonth}
              aria-label="Next month"
              className="grid h-9 w-9 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {salaryPulse !== null ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-muted/50 px-3 py-1 font-mono text-2xs text-foreground-muted">
              <span className="live-dot text-income" aria-hidden="true" />
              <span>
                Day {salaryPulse.daysElapsed} of {salaryPulse.daysInMonth}
                {salaryPulse.daysRemaining > 0
                  ? ` · ${salaryPulse.daysRemaining}d left`
                  : " · Closed"}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Link
            href="/retirement"
            className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-muted/60 px-2.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground min-[400px]:px-3"
          >
            <Compass className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            Retirement
          </Link>
          <Link
            href="/lifetime"
            className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-muted/60 px-2.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground min-[400px]:px-3"
          >
            <Trophy className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            Lifetime
          </Link>
          <Link
            href="/safety"
            className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-muted/60 px-2.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground min-[400px]:px-3"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-income" aria-hidden="true" />
            Safety
          </Link>
          <Link
            href="/transactions"
            className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-full border border-line-strong bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent min-[400px]:px-3.5"
          >
            Ledger
          </Link>
        </div>
      </header>

      {/* Row 0: 4 Top Salary Accountability Cards (what makes you save) */}
      {salaryPulse !== null ? (
        <SalaryAccountabilityCards
          pulse={salaryPulse}
          pace={monthlyPace}
          topSpending={initialTopSpending}
        />
      ) : null}

      {/* Row 1: Salary & Monthly Money Pulse */}
      {salaryPulse !== null ? <SalaryPulseHero pulse={salaryPulse} /> : null}

      {/* Row 1b: Spending Discipline & Daily Quotes */}
      {spendingQuotes !== null ? <SpendingQuotesPanel data={spendingQuotes} /> : null}

      {/* Row 2: All Credit Cards Overview & Graphs */}
      {cardsOverview !== null ? <CardsPulsePanel overview={cardsOverview} /> : null}

      {/* Row 3: Monthly Burn Pace + Spend Mix & Top Categories */}
      <div className="grid items-stretch gap-6 lg:grid-cols-[1.35fr_1fr]">
        {monthlyPace !== null ? <MonthlyPacePanel pace={monthlyPace} /> : null}
        <MonthBreakdownPanel
          spendMix={initialSpendMix}
          topSpending={initialTopSpending}
          salaryMinor={salaryPulse?.salaryMinor ?? 0}
        />
      </div>

      {/* Row 4: Investments Pulse + Live Activity & Upcoming Commitments */}
      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        {investmentPulse !== null ? <InvestmentPulsePanel pulse={investmentPulse} /> : null}
        <ActivityCommitmentsPanel recent={recentActivity} recurring={initialRecurringForecast} />
      </div>
    </section>
  );
}
