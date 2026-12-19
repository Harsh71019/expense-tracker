import { Injectable } from "@nestjs/common";
import {
  buildCategoryRollupNodes,
  computeNextOccurrence,
  groupCategoryRollupNodes,
  type AssetKind,
  type CardLatestBill,
  type CardOverviewItem,
  type CardsOverview,
  type CashflowBucket,
  type CashflowResponse,
  type CategoryRollup,
  type DashboardInvestments,
  type DashboardRange,
  type DashboardStats,
  type DashboardSummary,
  type DailySpendingBucket,
  type InvestmentAllocationItem,
  type InvestmentPulse,
  type LifetimeCategoryStat,
  type LifetimeFreelanceYear,
  type LifetimeHabitStat,
  type LifetimeIncomeStream,
  type LifetimeIncomeStreamKey,
  type LifetimeSalaryMonth,
  type LifetimeSalaryYear,
  type LifetimeStats,
  type LifetimeYearRow,
  type Month,
  type MonthlyPace,
  type MonthlyPacePoint,
  type MonthlySpending,
  type RecentActivityItem,
  type RecurringForecast,
  type RecurringForecastUpcomingItem,
  type SalaryPulse,
  type SalaryPulseSource,
  type SpendMix,
  type SpendingQuotesResponse,
  type TopSpendingItem,
  type WeeklySpendingBucket,
  sumMinorAmounts
} from "@treasury-ops/shared";

import { AccountRepository } from "../accounts/account.repository.js";
import { AssetRepository } from "../assets/asset.repository.js";
import { ValuationRepository } from "../assets/valuation.repository.js";
import { CreditCardBillRepository } from "../bills/credit-card-bill.repository.js";
import { CategoryRepository } from "../categories/category.repository.js";
import {
  istMonthBounds,
  listISTMonthDayKeys,
  toISTCalendarDate,
  toISTMonth
} from "../common/time/ist.js";
import { FinancialProfileRepository } from "../financial-profiles/financial-profile.repository.js";
import { previousMonth } from "../reports/month.js";
import { MonthlyRollupService } from "../reports/monthly-rollup.service.js";
import { RecurringRuleRepository } from "../recurring/recurring-rule.repository.js";
import { TransactionRepository } from "../transactions/transaction.repository.js";
import { mergeCategoryRollups, toTopSpendingItem } from "./dashboard-category.js";
import {
  chunk,
  deltaPct,
  endOfISTDay,
  istMonthEndInstant,
  listISTDayKeys,
  monthWindow,
  savingsRatePct,
  startOfISTDay
} from "./dashboard-date.js";
import { DashboardRepository } from "./dashboard.repository.js";
import { buildSpendingQuotesResponse } from "./spending-quotes.js";

const TREND_MONTHS = 6;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_DAYS: Record<DashboardRange, number> = { "1W": 7, "1M": 30, "6M": 182, "12M": 365 };
const RANGE_MONTHS: Readonly<Record<"6M" | "12M", number>> = { "6M": 6, "12M": 12 };

@Injectable()
export class DashboardService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly transactions: TransactionRepository,
    private readonly categories: CategoryRepository,
    private readonly assetRepository: AssetRepository,
    private readonly valuations: ValuationRepository,
    private readonly recurringRules: RecurringRuleRepository,
    private readonly rollups: MonthlyRollupService,
    private readonly dashboard: DashboardRepository,
    private readonly financialProfiles: FinancialProfileRepository,
    private readonly bills: CreditCardBillRepository
  ) {}

  async getSummary(userId: string): Promise<DashboardSummary> {
    const accounts = await this.accounts.list(userId);
    let totalBalanceMinor = 0;
    let assetsMinor = 0;
    let liabilitiesMinor = 0;
    for (const account of accounts) {
      totalBalanceMinor += account.balanceMinor;
      if (account.balanceMinor >= 0) assetsMinor += account.balanceMinor;
      else liabilitiesMinor += -account.balanceMinor;
    }
    return {
      totalBalanceMinor,
      activeAccountCount: accounts.length,
      assetsMinor,
      liabilitiesMinor
    };
  }

  async getRecentActivity(userId: string, limit: number): Promise<RecentActivityItem[]> {
    const [page, accounts] = await Promise.all([
      this.transactions.findMany(userId, { limit }),
      this.accounts.list(userId)
    ]);
    const nameById = new Map(accounts.map((account) => [account.id, account.name]));
    return page.items.map((txn) => ({
      id: txn.id,
      accountId: txn.accountId,
      accountName: nameById.get(txn.accountId) ?? "Unknown account",
      ...(txn.categoryId === undefined ? {} : { categoryId: txn.categoryId }),
      type: txn.type,
      amountMinor: txn.amountMinor,
      description: txn.description,
      occurredAt: txn.occurredAt,
      tags: txn.tags
    }));
  }

  async getStats(userId: string, period: Month | undefined): Promise<DashboardStats> {
    const month = period ?? toISTMonth(new Date());
    const months = monthWindow(month, TREND_MONTHS);
    const currentMonth = toISTMonth(new Date());

    const [monthRollups, netWorthTrend] = await Promise.all([
      Promise.all(months.map((m) => this.rollups.getOrCompute(userId, m))),
      Promise.all(
        months.map((m) => {
          const asOf = m === currentMonth ? new Date() : istMonthEndInstant(m);
          return this.netWorthMinorAsOf(userId, asOf);
        })
      )
    ]);

    const spentTrend = monthRollups.map((r) => r?.totalConsumptionMinor ?? 0);
    const incomeTrend = monthRollups.map((r) => r?.totalIncomeMinor ?? 0);
    const savingsRateTrend = spentTrend.map((spent, i) =>
      savingsRatePct(incomeTrend[i] ?? 0, spent)
    );

    const last = months.length - 1;
    const prev = last - 1;
    return {
      period: month,
      spent: {
        valueMinor: valueAt(spentTrend, last),
        deltaPct: deltaPct(valueAt(spentTrend, last), valueAt(spentTrend, prev)),
        trend: spentTrend
      },
      income: {
        valueMinor: valueAt(incomeTrend, last),
        deltaPct: deltaPct(valueAt(incomeTrend, last), valueAt(incomeTrend, prev)),
        trend: incomeTrend
      },
      savingsRate: {
        valuePct: savingsRateTrend[last] ?? null,
        deltaPct: nullableDeltaPct(savingsRateTrend[last], savingsRateTrend[prev]),
        trend: savingsRateTrend
      },
      netWorth: {
        valueMinor: valueAt(netWorthTrend, last),
        deltaPct: deltaPct(valueAt(netWorthTrend, last), valueAt(netWorthTrend, prev)),
        trend: netWorthTrend
      }
    };
  }

  async getCashflow(userId: string, range: DashboardRange): Promise<CashflowResponse> {
    if (range === "1W" || range === "1M") {
      const days = RANGE_DAYS[range];
      const to = new Date();
      const from = new Date(to.getTime() - (days - 1) * ONE_DAY_MS);
      const daily = await this.dashboard.cashflowDaily(
        userId,
        startOfISTDay(from),
        endOfISTDay(to)
      );
      const dayKeys = listISTDayKeys(from, to);

      if (range === "1W") {
        const buckets: CashflowBucket[] = dayKeys.map((day) => {
          const totals = daily.get(day);
          return {
            label: day,
            incomeMinor: totals?.incomeMinor ?? 0,
            expenseMinor: totals?.expenseMinor ?? 0
          };
        });
        return { range, buckets };
      }

      const buckets: CashflowBucket[] = chunk(dayKeys, 7).map((week) => {
        const summed = week.reduce(
          (acc, day) => {
            const totals = daily.get(day);
            return {
              incomeMinor: acc.incomeMinor + (totals?.incomeMinor ?? 0),
              expenseMinor: acc.expenseMinor + (totals?.expenseMinor ?? 0)
            };
          },
          { incomeMinor: 0, expenseMinor: 0 }
        );
        const label = week[0];
        if (label === undefined) throw new Error("Cashflow week chunk was unexpectedly empty.");
        return { label, ...summed };
      });
      return { range, buckets };
    }

    const monthCount = RANGE_MONTHS[range];
    const months = monthWindow(toISTMonth(new Date()), monthCount);
    const monthRollups = await Promise.all(months.map((m) => this.rollups.getOrCompute(userId, m)));
    const buckets: CashflowBucket[] = months.map((m, i) => ({
      label: m,
      incomeMinor: monthRollups[i]?.totalIncomeMinor ?? 0,
      expenseMinor: monthRollups[i]?.totalExpenseMinor ?? 0
    }));
    return { range, buckets };
  }

  async getMonthlySpending(userId: string): Promise<MonthlySpending> {
    const asOf = new Date();
    const period = toISTMonth(asOf);
    const { start } = istMonthBounds(period);
    const dailyTotals = await this.dashboard.consumptionDaily(userId, start, endOfISTDay(asOf));
    const asOfDay = toISTCalendarDate(asOf);
    const daily: DailySpendingBucket[] = listISTMonthDayKeys(period).map((day, index) => ({
      date: new Date(start.getTime() + index * ONE_DAY_MS),
      amountMinor: day <= asOfDay ? (dailyTotals.get(day)?.expenseMinor ?? 0) : 0
    }));
    const elapsedDays = daily.filter((bucket) => toISTCalendarDate(bucket.date) <= asOfDay);
    const weekly: WeeklySpendingBucket[] = chunk(elapsedDays, 7).map((days) => {
      const first = days[0];
      const last = days.at(-1);
      if (first === undefined || last === undefined) {
        throw new Error("Monthly spending week chunk was unexpectedly empty.");
      }
      return {
        startAt: first.date,
        endAt: last.date,
        amountMinor: sumMinorAmounts(days.map((day) => day.amountMinor))
      };
    });

    return {
      period,
      asOf,
      totalMinor: sumMinorAmounts(elapsedDays.map((day) => day.amountMinor)),
      daily,
      weekly
    };
  }

  async getTopSpending(
    userId: string,
    range: DashboardRange,
    limit: number
  ): Promise<TopSpendingItem[]> {
    const [totals, categories] = await Promise.all([
      this.categoryTotalsForRange(userId, range),
      // Archived too: their historical spend must keep rolling up to a parent.
      this.categories.list(userId, true)
    ]);
    return groupCategoryRollupNodes(buildCategoryRollupNodes(categories, totals))
      .map(toTopSpendingItem)
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .slice(0, limit);
  }

  async getSpendMix(userId: string, range: DashboardRange): Promise<SpendMix> {
    const [totals, categories] = await Promise.all([
      this.categoryTotalsForRange(userId, range),
      // Include archived categories so historical spend keeps its essential/lifestyle classification.
      this.categories.list(userId, true)
    ]);
    const categoriesById = new Map(categories.map((category) => [category.id, category]));

    let essential = 0;
    let lifestyle = 0;
    let uncategorized = 0;
    for (const total of totals) {
      const category =
        total.categoryId === undefined ? undefined : categoriesById.get(total.categoryId);
      if (category?.group === "essential") essential += total.spentMinor;
      else if (category?.group === "lifestyle") lifestyle += total.spentMinor;
      else uncategorized += total.spentMinor;
    }
    const totalMinor = essential + lifestyle + uncategorized;
    const pct = (value: number): number => (totalMinor === 0 ? 0 : (value / totalMinor) * 100);

    return {
      range,
      totalMinor,
      essential: { amountMinor: essential, pct: pct(essential) },
      lifestyle: { amountMinor: lifestyle, pct: pct(lifestyle) },
      uncategorized: { amountMinor: uncategorized, pct: pct(uncategorized) }
    };
  }

  async getInvestments(userId: string): Promise<DashboardInvestments> {
    const assets = await this.assetRepository.list(userId);
    const relevant = assets.filter(
      (asset) => asset.kind === "investment" || asset.kind === "fixed_deposit"
    );
    const items = await Promise.all(
      relevant.map(async (asset) => {
        const valuationHistory = await this.valuations.listByAsset(userId, asset.id);
        const latest = valuationHistory[0];
        const opening = valuationHistory[valuationHistory.length - 1];
        const currentValueMinor = latest?.valueMinor ?? 0;
        const returnPct =
          latest !== undefined && opening !== undefined && opening.valueMinor !== 0
            ? ((latest.valueMinor - opening.valueMinor) / Math.abs(opening.valueMinor)) * 100
            : null;
        const series = [...valuationHistory]
          .reverse()
          .map((valuation) => ({ valuedAt: valuation.valuedAt, valueMinor: valuation.valueMinor }));
        return {
          assetId: asset.id,
          name: asset.name,
          kind: asset.kind,
          currentValueMinor,
          returnPct,
          series
        };
      })
    );
    return { items };
  }

  async getRecurringForecast(userId: string, range: DashboardRange): Promise<RecurringForecast> {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + RANGE_DAYS[range] * ONE_DAY_MS);
    const [rules, categories] = await Promise.all([
      this.recurringRules.list(userId),
      this.categories.list(userId)
    ]);
    const categoriesById = new Map(categories.map((category) => [category.id, category]));

    let inMinor = 0;
    let outMinor = 0;
    const upcoming: RecurringForecastUpcomingItem[] = [];
    for (const rule of rules.filter((r) => !r.isPaused)) {
      let occurrence: Date | null = rule.nextRunAt;
      while (occurrence !== null && occurrence.getTime() <= windowEnd.getTime()) {
        if (occurrence.getTime() >= now.getTime()) {
          if (rule.template.type === "income") inMinor += rule.template.amountMinor;
          else outMinor += rule.template.amountMinor;

          const category =
            rule.template.categoryId === undefined
              ? undefined
              : categoriesById.get(rule.template.categoryId);
          upcoming.push({
            ruleId: rule.id,
            name: rule.template.description,
            ...(category?.icon === undefined ? {} : { icon: category.icon }),
            type: rule.template.type,
            amountMinor: rule.template.amountMinor,
            nextRunAt: occurrence
          });
        }
        occurrence = computeNextOccurrence(rule.rrule, rule.startAt, occurrence);
      }
    }
    upcoming.sort((a, b) => a.nextRunAt.getTime() - b.nextRunAt.getTime());

    return {
      range,
      inMinor,
      outMinor,
      netMinor: inMinor - outMinor,
      upcoming: upcoming.slice(0, 10)
    };
  }

  async getSalaryPulse(userId: string, period: Month | undefined): Promise<SalaryPulse> {
    const now = new Date();
    const currentMonth = toISTMonth(now);
    const month = period ?? currentMonth;
    const prevMonth = previousMonth(month);
    const { start: monthStart } = istMonthBounds(month);
    const monthEnd = istMonthEndInstant(month);
    const { start: prevStart } = istMonthBounds(prevMonth);
    const asOf = month === currentMonth ? now : monthEnd;

    const dayKeys = listISTMonthDayKeys(month);
    const daysInMonth = dayKeys.length;
    const todayKey = toISTCalendarDate(now);
    const daysElapsed =
      month < currentMonth
        ? daysInMonth
        : month > currentMonth
          ? 0
          : Math.min(daysInMonth, Number(todayKey.slice(8, 10)));
    const daysRemaining = Math.max(0, daysInMonth - daysElapsed);

    const [
      currentRollup,
      prevRollup,
      currentSalaryVersion,
      prevSalaryVersion,
      fundingInvestedMap,
      categoryInvestedMap,
      rules,
      billsPage
    ] = await Promise.all([
      this.rollups.getOrCompute(userId, month),
      this.rollups.getOrCompute(userId, prevMonth),
      this.financialProfiles.findEffectiveSalaryVersion(userId, asOf),
      this.financialProfiles.findEffectiveSalaryVersion(userId, istMonthEndInstant(prevMonth)),
      this.dashboard.assetFundingInvestedByMonth(userId, prevStart, monthEnd),
      this.dashboard.categoryInvestedByMonth(userId, prevStart, monthEnd),
      this.recurringRules.list(userId),
      this.bills.findMany(userId, { limit: 200 })
    ]);

    const actualIncomeMinor = currentRollup?.totalIncomeMinor ?? 0;
    const prevActualIncomeMinor = prevRollup?.totalIncomeMinor ?? 0;

    let salarySource: SalaryPulseSource = "none";
    let salaryMinor = 0;
    if (currentSalaryVersion !== null) {
      salarySource = "configured";
      salaryMinor = currentSalaryVersion.netMonthlySalaryMinor;
    } else if (actualIncomeMinor > 0) {
      salarySource = "actual_income";
      salaryMinor = actualIncomeMinor;
    }

    const prevSalaryMinor =
      prevSalaryVersion !== null ? prevSalaryVersion.netMonthlySalaryMinor : prevActualIncomeMinor;

    const categoryInvestedMinor = categoryInvestedMap.get(month) ?? 0;
    const prevCategoryInvestedMinor = categoryInvestedMap.get(prevMonth) ?? 0;
    const spentMinor = Math.max(
      0,
      (currentRollup?.totalConsumptionMinor ?? 0) - categoryInvestedMinor
    );
    const prevSpentMinor = Math.max(
      0,
      (prevRollup?.totalConsumptionMinor ?? 0) - prevCategoryInvestedMinor
    );
    const investedMinor = (fundingInvestedMap.get(month) ?? 0) + categoryInvestedMinor;
    const prevInvestedMinor = (fundingInvestedMap.get(prevMonth) ?? 0) + prevCategoryInvestedMinor;

    const savedMinor = salaryMinor - spentMinor;
    const prevSavedMinor = prevSalaryMinor - prevSpentMinor;
    const leftOfSalaryMinor = salaryMinor - spentMinor - investedMinor;

    // Remaining scheduled recurring expenses + unpaid credit card bills due before month end
    // (only meaningful for the current or future month; past months have 0 remaining commitments).
    let committedRemainingMinor = 0;
    if (month >= currentMonth) {
      const windowStart = month === currentMonth ? now : monthStart;
      for (const rule of rules) {
        if (rule.isPaused || rule.template.type !== "expense") continue;
        let occurrence: Date | null = rule.nextRunAt;
        while (occurrence !== null && occurrence.getTime() <= monthEnd.getTime()) {
          if (occurrence.getTime() >= windowStart.getTime()) {
            committedRemainingMinor += rule.template.amountMinor;
          }
          occurrence = computeNextOccurrence(rule.rrule, rule.startAt, occurrence);
        }
      }
      for (const bill of billsPage.items) {
        if (
          bill.paymentStatus !== "paid" &&
          bill.remainingMinor > 0 &&
          bill.dueDate.getTime() >= monthStart.getTime() &&
          bill.dueDate.getTime() <= monthEnd.getTime()
        ) {
          committedRemainingMinor += bill.remainingMinor;
        }
      }
    }

    const freeToSpendMinor = leftOfSalaryMinor - committedRemainingMinor;
    const dailySafeSpendMinor =
      daysRemaining > 0 && freeToSpendMinor > 0 ? Math.floor(freeToSpendMinor / daysRemaining) : 0;

    const rate = (value: number): number | null =>
      salaryMinor > 0 ? (value / salaryMinor) * 100 : null;

    return {
      period: month,
      daysInMonth,
      daysElapsed,
      daysRemaining,
      salarySource,
      salaryMinor,
      actualIncomeMinor,
      spentMinor,
      investedMinor,
      savedMinor,
      leftOfSalaryMinor,
      committedRemainingMinor,
      freeToSpendMinor,
      dailySafeSpendMinor,
      savingsRatePct: rate(savedMinor),
      investedRatePct: rate(investedMinor),
      spentRatePct: rate(spentMinor),
      deltas: {
        spentDeltaPct: deltaPct(spentMinor, prevSpentMinor),
        investedDeltaPct: deltaPct(investedMinor, prevInvestedMinor),
        savedDeltaPct: deltaPct(savedMinor, prevSavedMinor)
      }
    };
  }

  async getCardsOverview(userId: string, period: Month | undefined): Promise<CardsOverview> {
    const now = new Date();
    const currentMonth = toISTMonth(now);
    const month = period ?? currentMonth;
    const prevMonth = previousMonth(month);
    const trendMonths = monthWindow(month, TREND_MONTHS);
    const firstTrendMonth = trendMonths[0] ?? month;
    const { start: trendStart } = istMonthBounds(firstTrendMonth);
    const { start: monthStart } = istMonthBounds(month);
    const monthEnd = istMonthEndInstant(month);
    const dailyEnd = month === currentMonth ? endOfISTDay(now) : monthEnd;

    const [allAccounts, billsPage] = await Promise.all([
      this.accounts.list(userId),
      this.bills.findMany(userId, { limit: 200 })
    ]);
    const creditCards = allAccounts.filter((account) => account.type === "credit_card");
    const cardIds = creditCards.map((card) => card.id);

    const [dailyByCard, monthlyByCard] = await Promise.all([
      this.dashboard.accountSpendDaily(userId, cardIds, monthStart, dailyEnd),
      this.dashboard.accountSpendMonthly(userId, cardIds, trendStart, monthEnd)
    ]);

    const latestBillByCard = new Map<string, CardLatestBill>();
    const unpaidByCard = new Map<string, number>();
    for (const bill of billsPage.items) {
      if (bill.paymentStatus !== "paid" && bill.remainingMinor > 0) {
        unpaidByCard.set(
          bill.accountId,
          (unpaidByCard.get(bill.accountId) ?? 0) + bill.remainingMinor
        );
      }
      if (!latestBillByCard.has(bill.accountId)) {
        latestBillByCard.set(bill.accountId, {
          billId: bill.id,
          amountDueMinor: bill.amountDueMinor,
          paidMinor: bill.paidMinor,
          remainingMinor: bill.remainingMinor,
          dueDate: bill.dueDate,
          paymentStatus: bill.paymentStatus
        });
      }
    }

    const dayKeys = listISTMonthDayKeys(month);
    const todayKey = toISTCalendarDate(now);

    let totalCardSpendMinor = 0;
    let totalUnpaidBillsMinor = 0;

    const cards: CardOverviewItem[] = creditCards.map((card) => {
      const cardDays = dailyByCard.get(card.id);
      const cardMonths = monthlyByCard.get(card.id);
      let txnCount = 0;
      const dailySeries: DailySpendingBucket[] = dayKeys.map((day, index) => {
        const entry = month === currentMonth && day > todayKey ? undefined : cardDays?.get(day);
        if (entry !== undefined) txnCount += entry.txnCount;
        return {
          date: new Date(monthStart.getTime() + index * ONE_DAY_MS),
          amountMinor: entry?.amountMinor ?? 0
        };
      });

      const spentThisMonthMinor = cardMonths?.get(month) ?? 0;
      const prevMonthSpentMinor = cardMonths?.get(prevMonth) ?? 0;
      totalCardSpendMinor += spentThisMonthMinor;
      totalUnpaidBillsMinor += unpaidByCard.get(card.id) ?? 0;

      return {
        accountId: card.id,
        name: card.name,
        balanceMinor: card.balanceMinor,
        spentThisMonthMinor,
        prevMonthSpentMinor,
        deltaPct: deltaPct(spentThisMonthMinor, prevMonthSpentMinor),
        txnCount,
        dailySeries,
        monthlyTrend: trendMonths.map((m) => ({
          month: m,
          amountMinor: cardMonths?.get(m) ?? 0
        })),
        statementDay: card.creditCardConfig?.statementDay ?? null,
        dueDay: card.creditCardConfig?.dueDay ?? null,
        latestBill: latestBillByCard.get(card.id) ?? null
      };
    });

    cards.sort(
      (a, b) => b.spentThisMonthMinor - a.spentThisMonthMinor || a.name.localeCompare(b.name)
    );

    return {
      period: month,
      totalCardSpendMinor,
      totalUnpaidBillsMinor,
      trendMonths,
      cards
    };
  }

  async getMonthlyPace(userId: string, period: Month | undefined): Promise<MonthlyPace> {
    const now = new Date();
    const currentMonth = toISTMonth(now);
    const month = period ?? currentMonth;
    const prevMonth = previousMonth(month);
    const { start: monthStart } = istMonthBounds(month);
    const monthEnd = istMonthEndInstant(month);
    const { start: prevStart } = istMonthBounds(prevMonth);
    const prevEnd = istMonthEndInstant(prevMonth);

    const currentDailyEnd = month === currentMonth ? endOfISTDay(now) : monthEnd;
    const [currentDaily, prevDaily] = await Promise.all([
      this.dashboard.consumptionDaily(userId, monthStart, currentDailyEnd),
      this.dashboard.consumptionDaily(userId, prevStart, prevEnd)
    ]);

    const currentDayKeys = listISTMonthDayKeys(month);
    const prevDayKeys = listISTMonthDayKeys(prevMonth);
    const daysInMonth = currentDayKeys.length;
    const todayKey = toISTCalendarDate(now);
    const daysElapsed =
      month < currentMonth
        ? daysInMonth
        : month > currentMonth
          ? 0
          : Math.min(daysInMonth, Number(todayKey.slice(8, 10)));

    let runningCurrent = 0;
    let runningPrev = 0;
    const points: MonthlyPacePoint[] = currentDayKeys.map((dayKey, index) => {
      const dayNumber = index + 1;
      const isFuture = month > currentMonth || (month === currentMonth && dayKey > todayKey);
      const dailyMinor = isFuture ? 0 : (currentDaily.get(dayKey)?.expenseMinor ?? 0);
      if (!isFuture) runningCurrent += dailyMinor;

      const prevDayKey = prevDayKeys[index];
      if (prevDayKey !== undefined) {
        runningPrev += prevDaily.get(prevDayKey)?.expenseMinor ?? 0;
      }

      return {
        day: dayNumber,
        date: new Date(monthStart.getTime() + index * ONE_DAY_MS),
        dailyMinor,
        cumulativeMinor: isFuture ? null : runningCurrent,
        previousCumulativeMinor: prevDayKey === undefined ? null : runningPrev
      };
    });

    // If previous month had more days than current month, include its full total in previousTotalMinor.
    let previousTotalMinor = runningPrev;
    for (let i = currentDayKeys.length; i < prevDayKeys.length; i++) {
      const extraKey = prevDayKeys[i];
      if (extraKey !== undefined) {
        previousTotalMinor += prevDaily.get(extraKey)?.expenseMinor ?? 0;
      }
    }

    const samePointIndex = Math.min(daysElapsed, prevDayKeys.length) - 1;
    const previousSamePointMinor =
      samePointIndex >= 0
        ? (points[samePointIndex]?.previousCumulativeMinor ?? previousTotalMinor)
        : 0;

    return {
      period: month,
      previousPeriod: prevMonth,
      daysInMonth,
      daysElapsed,
      currentTotalMinor: runningCurrent,
      previousTotalMinor,
      previousSamePointMinor,
      paceDeltaPct: deltaPct(runningCurrent, previousSamePointMinor),
      points
    };
  }

  async getInvestmentPulse(userId: string, period: Month | undefined): Promise<InvestmentPulse> {
    const month = period ?? toISTMonth(new Date());
    const months = monthWindow(month, TREND_MONTHS);
    const firstMonth = months[0] ?? month;
    const { start } = istMonthBounds(firstMonth);
    const end = istMonthEndInstant(month);

    const [investedMap, investments] = await Promise.all([
      this.dashboard.investedByMonth(userId, start, end),
      this.getInvestments(userId)
    ]);

    let totalPortfolioMinor = 0;
    let totalOpeningMinor = 0;
    const byKind = new Map<AssetKind, { valueMinor: number; count: number }>();

    for (const item of investments.items) {
      totalPortfolioMinor += item.currentValueMinor;
      const opening = item.series[0]?.valueMinor ?? item.currentValueMinor;
      totalOpeningMinor += opening;
      const current = byKind.get(item.kind) ?? { valueMinor: 0, count: 0 };
      byKind.set(item.kind, {
        valueMinor: current.valueMinor + item.currentValueMinor,
        count: current.count + 1
      });
    }

    const totalReturnPct =
      totalOpeningMinor !== 0
        ? ((totalPortfolioMinor - totalOpeningMinor) / Math.abs(totalOpeningMinor)) * 100
        : null;

    const allocationBase = [...byKind.values()].reduce(
      (sum, entry) => sum + Math.max(0, entry.valueMinor),
      0
    );
    const allocation: InvestmentAllocationItem[] = [...byKind.entries()]
      .map(([kind, entry]) => ({
        kind,
        valueMinor: entry.valueMinor,
        pct: allocationBase > 0 ? (Math.max(0, entry.valueMinor) / allocationBase) * 100 : 0,
        count: entry.count
      }))
      .sort((a, b) => b.valueMinor - a.valueMinor);

    return {
      period: month,
      investedThisMonthMinor: investedMap.get(month) ?? 0,
      totalPortfolioMinor,
      totalReturnPct,
      monthly: months.map((m) => ({
        month: m,
        investedMinor: investedMap.get(m) ?? 0
      })),
      allocation
    };
  }

  async getLifetimeStats(userId: string): Promise<LifetimeStats> {
    const [span, rows, biggestExpense, allCategories, currentNetWorthMinor] = await Promise.all([
      this.dashboard.lifetimeSpan(userId),
      this.dashboard.lifetimeMonthlyByCategory(userId),
      this.dashboard.lifetimeBiggestExpense(userId),
      this.categories.list(userId, true),
      this.netWorthMinorAsOf(userId, new Date())
    ]);

    const categoryById = new Map(allCategories.map((c) => [c.id, c]));
    const rootOf = (categoryId: string | null): (typeof allCategories)[number] | null => {
      if (categoryId === null) return null;
      let current = categoryById.get(categoryId);
      const seen = new Set<string>();
      while (
        current !== undefined &&
        current.parentId !== undefined &&
        !seen.has(current.parentId)
      ) {
        seen.add(current.id);
        const parent = categoryById.get(current.parentId);
        if (parent === undefined) break;
        current = parent;
      }
      return current ?? null;
    };

    const isInvestmentRoot = (rootName: string | null): boolean => {
      if (rootName === null) return false;
      const lower = rootName.trim().toLowerCase();
      return lower === "investment" || lower === "investments";
    };

    const classifyIncomeStream = (rootName: string | null): LifetimeIncomeStreamKey => {
      if (rootName === null) return "other";
      const lower = rootName.trim().toLowerCase();
      if (lower.includes("salary")) return "salary";
      if (lower.includes("freelance") || lower.includes("business")) return "freelance";
      if (
        lower.includes("dividend") ||
        lower.includes("interest") ||
        lower.includes("investment return")
      ) {
        return "passive";
      }
      if (lower.includes("refund") || lower.includes("reimbursement")) return "refunds";
      if (lower.includes("gift")) return "gifts";
      return "other";
    };

    let earnedMinor = 0;
    let spentMinor = 0;
    let investedMinor = 0;

    const streamTotals: Record<LifetimeIncomeStreamKey, { amountMinor: number; txnCount: number }> =
      {
        salary: { amountMinor: 0, txnCount: 0 },
        freelance: { amountMinor: 0, txnCount: 0 },
        passive: { amountMinor: 0, txnCount: 0 },
        refunds: { amountMinor: 0, txnCount: 0 },
        gifts: { amountMinor: 0, txnCount: 0 },
        other: { amountMinor: 0, txnCount: 0 }
      };

    const salaryByMonth = new Map<string, { amountMinor: number; txnCount: number }>();
    let firstSalaryAt: Date | null = null;
    let latestSalaryAt: Date | null = null;

    const freelanceByYear = new Map<number, { totalMinor: number; paymentCount: number }>();
    let freelanceLargestMinor = 0;
    let freelanceFirstAt: Date | null = null;
    let freelanceLastAt: Date | null = null;

    const yearMap = new Map<
      number,
      {
        earnedMinor: number;
        salaryMinor: number;
        freelanceMinor: number;
        spentMinor: number;
        investedMinor: number;
        txnCount: number;
      }
    >();
    const monthEarned = new Map<string, number>();
    const monthSpent = new Map<string, number>();

    const rootSpendMap = new Map<
      string,
      {
        categoryId: string | undefined;
        name: string;
        color: string | undefined;
        amountMinor: number;
        txnCount: number;
      }
    >();

    for (const row of rows) {
      const year = Number(row.month.slice(0, 4));
      const yr = yearMap.get(year) ?? {
        earnedMinor: 0,
        salaryMinor: 0,
        freelanceMinor: 0,
        spentMinor: 0,
        investedMinor: 0,
        txnCount: 0
      };
      yr.txnCount += row.txnCount;

      const root = rootOf(row.categoryId);
      const rootName = root?.name ?? null;

      if (row.type === "income") {
        earnedMinor += row.amountMinor;
        yr.earnedMinor += row.amountMinor;
        monthEarned.set(row.month, (monthEarned.get(row.month) ?? 0) + row.amountMinor);

        const streamKey = classifyIncomeStream(rootName);
        streamTotals[streamKey].amountMinor += row.amountMinor;
        streamTotals[streamKey].txnCount += row.txnCount;

        if (streamKey === "salary") {
          yr.salaryMinor += row.amountMinor;
          const prev = salaryByMonth.get(row.month) ?? { amountMinor: 0, txnCount: 0 };
          salaryByMonth.set(row.month, {
            amountMinor: prev.amountMinor + row.amountMinor,
            txnCount: prev.txnCount + row.txnCount
          });
          if (row.firstAt !== null && (firstSalaryAt === null || row.firstAt < firstSalaryAt)) {
            firstSalaryAt = row.firstAt;
          }
          if (row.lastAt !== null && (latestSalaryAt === null || row.lastAt > latestSalaryAt)) {
            latestSalaryAt = row.lastAt;
          }
        } else if (streamKey === "freelance") {
          yr.freelanceMinor += row.amountMinor;
          const prev = freelanceByYear.get(year) ?? { totalMinor: 0, paymentCount: 0 };
          freelanceByYear.set(year, {
            totalMinor: prev.totalMinor + row.amountMinor,
            paymentCount: prev.paymentCount + row.txnCount
          });
          if (row.maxAmountMinor > freelanceLargestMinor) {
            freelanceLargestMinor = row.maxAmountMinor;
          }
          if (
            row.firstAt !== null &&
            (freelanceFirstAt === null || row.firstAt < freelanceFirstAt)
          ) {
            freelanceFirstAt = row.firstAt;
          }
          if (row.lastAt !== null && (freelanceLastAt === null || row.lastAt > freelanceLastAt)) {
            freelanceLastAt = row.lastAt;
          }
        }
      } else {
        const isInvestment = row.isAssetFunding || isInvestmentRoot(rootName);
        if (isInvestment) {
          investedMinor += row.amountMinor;
          yr.investedMinor += row.amountMinor;
        } else {
          spentMinor += row.amountMinor;
          yr.spentMinor += row.amountMinor;
          monthSpent.set(row.month, (monthSpent.get(row.month) ?? 0) + row.amountMinor);

          const key = root?.id ?? "__uncategorized__";
          const current = rootSpendMap.get(key) ?? {
            categoryId: root?.id,
            name: root?.name ?? "Uncategorized",
            color: root?.color,
            amountMinor: 0,
            txnCount: 0
          };
          current.amountMinor += row.amountMinor;
          current.txnCount += row.txnCount;
          rootSpendMap.set(key, current);
        }
      }

      yearMap.set(year, yr);
    }

    const savedMinor = earnedMinor - spentMinor;
    const totalSavingsRatePct = savingsRatePct(earnedMinor, spentMinor);
    const investedRatePct = earnedMinor > 0 ? (investedMinor / earnedMinor) * 100 : null;

    // Salary progression monthly & yearly
    const salaryMonthly: LifetimeSalaryMonth[] = [...salaryByMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, entry]) => ({
        month,
        amountMinor: entry.amountMinor,
        txnCount: entry.txnCount
      }));

    const salaryByYearMap = new Map<
      number,
      { totalMinor: number; maxMonthMinor: number; monthsPaid: number }
    >();
    let peakSalaryMonth: { month: Month; amountMinor: number } | null = null;
    for (const item of salaryMonthly) {
      if (peakSalaryMonth === null || item.amountMinor > peakSalaryMonth.amountMinor) {
        peakSalaryMonth = { month: item.month, amountMinor: item.amountMinor };
      }
      const year = Number(item.month.slice(0, 4));
      const cur = salaryByYearMap.get(year) ?? { totalMinor: 0, maxMonthMinor: 0, monthsPaid: 0 };
      cur.totalMinor += item.amountMinor;
      cur.monthsPaid += 1;
      if (item.amountMinor > cur.maxMonthMinor) cur.maxMonthMinor = item.amountMinor;
      salaryByYearMap.set(year, cur);
    }

    const sortedSalaryYears = [...salaryByYearMap.entries()].sort(([a], [b]) => a - b);
    const salaryYearly: LifetimeSalaryYear[] = sortedSalaryYears.map(([year, cur], idx) => {
      const avgMonthlyMinor = cur.monthsPaid > 0 ? Math.round(cur.totalMinor / cur.monthsPaid) : 0;
      const prevEntry = idx > 0 ? sortedSalaryYears[idx - 1] : undefined;
      const prevAvg =
        prevEntry !== undefined && prevEntry[1].monthsPaid > 0
          ? Math.round(prevEntry[1].totalMinor / prevEntry[1].monthsPaid)
          : null;
      return {
        year,
        totalMinor: cur.totalMinor,
        avgMonthlyMinor,
        maxMonthMinor: cur.maxMonthMinor,
        monthsPaid: cur.monthsPaid,
        yoyGrowthPct: prevAvg !== null && prevAvg > 0 ? deltaPct(avgMonthlyMinor, prevAvg) : null
      };
    });

    const firstYearAvgMonthlyMinor = salaryYearly[0]?.avgMonthlyMinor ?? 0;
    const latestYearAvgMonthlyMinor = salaryYearly[salaryYearly.length - 1]?.avgMonthlyMinor ?? 0;
    const growthMultiple =
      firstYearAvgMonthlyMinor > 0 && latestYearAvgMonthlyMinor > 0
        ? Math.round((latestYearAvgMonthlyMinor / firstYearAvgMonthlyMinor) * 10) / 10
        : null;

    // Freelance summary
    const freelanceTotalMinor = streamTotals.freelance.amountMinor;
    const freelanceCount = streamTotals.freelance.txnCount;
    const freelanceYearly: LifetimeFreelanceYear[] = [...freelanceByYear.entries()]
      .sort(([a], [b]) => a - b)
      .map(([year, entry]) => ({
        year,
        totalMinor: entry.totalMinor,
        paymentCount: entry.paymentCount
      }));

    // Income streams list
    const STREAM_LABELS: Record<LifetimeIncomeStreamKey, string> = {
      salary: "Salary",
      freelance: "Freelance & Business",
      passive: "Dividends & Interest",
      refunds: "Refunds & Reimbursements",
      gifts: "Gifts Received",
      other: "Other Income"
    };
    const incomeStreams: LifetimeIncomeStream[] = (
      ["salary", "freelance", "refunds", "gifts", "passive", "other"] as const
    )
      .map((key) => ({
        key,
        label: STREAM_LABELS[key],
        amountMinor: streamTotals[key].amountMinor,
        txnCount: streamTotals[key].txnCount,
        pct: earnedMinor > 0 ? (streamTotals[key].amountMinor / earnedMinor) * 100 : 0
      }))
      .filter((s) => s.amountMinor > 0)
      .sort((a, b) => b.amountMinor - a.amountMinor);

    // Yearly breakdown
    const yearly: LifetimeYearRow[] = [...yearMap.entries()]
      .sort(([a], [b]) => a - b)
      .map(([year, yr]) => {
        const yearSavedMinor = yr.earnedMinor - yr.spentMinor;
        return {
          year,
          earnedMinor: yr.earnedMinor,
          salaryMinor: yr.salaryMinor,
          freelanceMinor: yr.freelanceMinor,
          spentMinor: yr.spentMinor,
          investedMinor: yr.investedMinor,
          savedMinor: yearSavedMinor,
          savingsRatePct: savingsRatePct(yr.earnedMinor, yr.spentMinor),
          txnCount: yr.txnCount
        };
      });

    // Top spending categories & most frequent habits
    const spendList = [...rootSpendMap.values()];
    const topCategories: LifetimeCategoryStat[] = [...spendList]
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .slice(0, 10)
      .map((entry) => ({
        ...(entry.categoryId === undefined ? {} : { categoryId: entry.categoryId }),
        name: entry.name,
        ...(entry.color === undefined ? {} : { color: entry.color }),
        amountMinor: entry.amountMinor,
        txnCount: entry.txnCount,
        pctOfSpent: spentMinor > 0 ? (entry.amountMinor / spentMinor) * 100 : 0
      }));

    const mostFrequentCategories: LifetimeHabitStat[] = [...spendList]
      .filter((entry) => entry.categoryId !== undefined && entry.txnCount > 0)
      .sort((a, b) => b.txnCount - a.txnCount)
      .slice(0, 6)
      .map((entry) => ({
        ...(entry.categoryId === undefined ? {} : { categoryId: entry.categoryId }),
        name: entry.name,
        amountMinor: entry.amountMinor,
        txnCount: entry.txnCount,
        avgTxnMinor: Math.round(entry.amountMinor / entry.txnCount)
      }));

    // Records
    let bestEarningYear: { year: number; amountMinor: number } | null = null;
    let bestSavingsYear: {
      year: number;
      savedMinor: number;
      savingsRatePct: number | null;
    } | null = null;
    for (const yr of yearly) {
      if (bestEarningYear === null || yr.earnedMinor > bestEarningYear.amountMinor) {
        bestEarningYear = { year: yr.year, amountMinor: yr.earnedMinor };
      }
      if (
        yr.earnedMinor > 0 &&
        (bestSavingsYear === null || yr.savedMinor > bestSavingsYear.savedMinor)
      ) {
        bestSavingsYear = {
          year: yr.year,
          savedMinor: yr.savedMinor,
          savingsRatePct: yr.savingsRatePct
        };
      }
    }

    let bestEarningMonth: { month: Month; amountMinor: number } | null = null;
    for (const [month, amountMinor] of monthEarned.entries()) {
      if (bestEarningMonth === null || amountMinor > bestEarningMonth.amountMinor) {
        bestEarningMonth = { month, amountMinor };
      }
    }

    let biggestExpenseMonth: { month: Month; amountMinor: number } | null = null;
    for (const [month, amountMinor] of monthSpent.entries()) {
      if (biggestExpenseMonth === null || amountMinor > biggestExpenseMonth.amountMinor) {
        biggestExpenseMonth = { month, amountMinor };
      }
    }

    const biggestSingleExpense =
      biggestExpense === null
        ? null
        : {
            description: biggestExpense.description,
            categoryName: rootOf(biggestExpense.categoryId)?.name ?? "Uncategorized",
            amountMinor: biggestExpense.amountMinor,
            occurredAt: biggestExpense.occurredAt
          };

    return {
      span: {
        firstTxnAt: span.firstTxnAt,
        lastTxnAt: span.lastTxnAt,
        totalTransactions: span.totalTransactions,
        activeMonths: span.activeMonths,
        activeYears: span.activeYears
      },
      totals: {
        earnedMinor,
        spentMinor,
        investedMinor,
        savedMinor,
        savingsRatePct: totalSavingsRatePct,
        investedRatePct,
        salaryMinor: streamTotals.salary.amountMinor,
        freelanceMinor: freelanceTotalMinor,
        passiveMinor: streamTotals.passive.amountMinor,
        otherIncomeMinor:
          streamTotals.refunds.amountMinor +
          streamTotals.gifts.amountMinor +
          streamTotals.other.amountMinor,
        currentNetWorthMinor
      },
      salaryProgression: {
        totalMinor: streamTotals.salary.amountMinor,
        paycheckCount: streamTotals.salary.txnCount,
        firstSalaryAt,
        latestSalaryAt,
        firstYearAvgMonthlyMinor,
        latestYearAvgMonthlyMinor,
        growthMultiple,
        peakMonth: peakSalaryMonth,
        monthly: salaryMonthly,
        yearly: salaryYearly
      },
      freelance: {
        totalMinor: freelanceTotalMinor,
        paymentCount: freelanceCount,
        avgPaymentMinor: freelanceCount > 0 ? Math.round(freelanceTotalMinor / freelanceCount) : 0,
        largestPaymentMinor: freelanceLargestMinor,
        shareOfEarnedPct: earnedMinor > 0 ? (freelanceTotalMinor / earnedMinor) * 100 : null,
        firstAt: freelanceFirstAt,
        lastAt: freelanceLastAt,
        yearly: freelanceYearly
      },
      incomeStreams,
      yearly,
      topCategories,
      mostFrequentCategories,
      records: {
        bestEarningYear,
        bestSavingsYear,
        bestEarningMonth,
        biggestExpenseMonth,
        biggestSingleExpense
      }
    };
  }

  async getSpendingQuotes(
    userId: string,
    period: Month | undefined
  ): Promise<SpendingQuotesResponse> {
    const [salaryPulse, topSpending] = await Promise.all([
      this.getSalaryPulse(userId, period),
      this.getTopSpending(userId, "1M", 1)
    ]);
    const topDrain = topSpending[0] ?? null;

    return buildSpendingQuotesResponse({
      now: new Date(),
      topDrainCategory: topDrain?.name ?? null,
      topDrainMinor: topDrain?.amountMinor ?? 0,
      savingsRatePct: salaryPulse.savingsRatePct
    });
  }

  private async netWorthMinorAsOf(userId: string, asOf: Date): Promise<number> {
    const [accountsMinor, assetsMinor, receivablesMinor] = await Promise.all([
      this.dashboard.accountsBalanceMinorAsOf(userId, asOf),
      this.dashboard.assetsValueMinorAsOf(userId, asOf),
      this.dashboard.receivablesOutstandingMinorAsOf(userId, asOf)
    ]);
    return accountsMinor + assetsMinor + receivablesMinor;
  }

  private async categoryTotalsForRange(
    userId: string,
    range: DashboardRange
  ): Promise<CategoryRollup[]> {
    if (range === "1W" || range === "1M") {
      const days = RANGE_DAYS[range];
      const to = new Date();
      const from = new Date(to.getTime() - (days - 1) * ONE_DAY_MS);
      return this.dashboard.categoryTotals(userId, startOfISTDay(from), endOfISTDay(to));
    }
    const months = monthWindow(toISTMonth(new Date()), RANGE_MONTHS[range]);
    const monthRollups = await Promise.all(months.map((m) => this.rollups.getOrCompute(userId, m)));
    const byCategoryAcrossMonths = monthRollups.flatMap(
      (rollup) => rollup?.consumptionByCategory ?? []
    );
    return mergeCategoryRollups(byCategoryAcrossMonths);
  }
}

function valueAt(values: readonly number[], index: number): number {
  return values[index] ?? 0;
}

function nullableDeltaPct(
  current: number | null | undefined,
  previous: number | null | undefined
): number | null {
  if (current === undefined || current === null || previous === undefined || previous === null) {
    return null;
  }
  return deltaPct(current, previous);
}
