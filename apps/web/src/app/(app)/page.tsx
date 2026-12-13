import type { Month } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import {
  DashboardOverview,
  DEFAULT_PANEL_RANGE,
  TOP_SPENDING_LIMIT,
  getCardsOverview,
  getInvestmentPulse,
  getMonthlyPace,
  getRecentActivity,
  getRecurringForecast,
  getSalaryPulse,
  getSpendMix,
  getSpendingQuotes,
  getTopSpending
} from "@/features/dashboard";

function currentISTMonth(): Month {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit"
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "2026";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

export default async function DashboardPage(): Promise<ReactNode> {
  const initialPeriod = currentISTMonth();

  const [
    salaryPulse,
    cardsOverview,
    monthlyPace,
    investmentPulse,
    spendMix,
    topSpending,
    recurringForecast,
    recentActivity,
    spendingQuotes
  ] = await Promise.all([
    getSalaryPulse(initialPeriod),
    getCardsOverview(initialPeriod),
    getMonthlyPace(initialPeriod),
    getInvestmentPulse(initialPeriod),
    getSpendMix(DEFAULT_PANEL_RANGE),
    getTopSpending(DEFAULT_PANEL_RANGE, TOP_SPENDING_LIMIT),
    getRecurringForecast(DEFAULT_PANEL_RANGE),
    getRecentActivity(8),
    getSpendingQuotes(initialPeriod)
  ]);

  return (
    <DashboardOverview
      initialPeriod={initialPeriod}
      initialSalaryPulse={salaryPulse}
      initialCardsOverview={cardsOverview}
      initialMonthlyPace={monthlyPace}
      initialInvestmentPulse={investmentPulse}
      initialSpendMix={spendMix}
      initialTopSpending={topSpending}
      initialRecurringForecast={recurringForecast}
      initialRecentActivity={recentActivity}
      initialSpendingQuotes={spendingQuotes}
    />
  );
}
