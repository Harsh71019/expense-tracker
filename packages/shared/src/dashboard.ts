import { z } from "zod";

import { AccountIdSchema } from "./account.js";
import { AssetIdSchema, AssetKindSchema } from "./asset.js";
import { BillPaymentStatusSchema, CreditCardBillIdSchema } from "./bill.js";
import { CategoryIdSchema } from "./category.js";
import { CategoryRollupNodeSchema } from "./category-tree.js";
import { MonthSchema } from "./report.js";
import { RecurringRuleIdSchema } from "./recurring.js";
import { TransactionIdSchema, TransactionTypeSchema } from "./transaction.js";

export const DashboardRangeSchema = z.enum(["1W", "1M", "6M", "12M"]);

export const DashboardSummarySchema = z.object({
  totalBalanceMinor: z.number().int(),
  activeAccountCount: z.number().int().min(0),
  assetsMinor: z.number().int().min(0),
  liabilitiesMinor: z.number().int().min(0)
});

export const RecentActivityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10)
});

export const RecentActivityItemSchema = z.object({
  id: TransactionIdSchema,
  accountId: AccountIdSchema,
  accountName: z.string(),
  categoryId: CategoryIdSchema.optional(),
  type: TransactionTypeSchema,
  amountMinor: z.number().int().positive(),
  description: z.string(),
  occurredAt: z.coerce.date(),
  tags: z.array(z.string())
});

export const DashboardStatsQuerySchema = z.object({
  period: MonthSchema.optional()
});

const MoneyStatSchema = z.object({
  valueMinor: z.number().int(),
  deltaPct: z.number().nullable(),
  trend: z.array(z.number().int())
});

const PercentStatSchema = z.object({
  valuePct: z.number().nullable(),
  deltaPct: z.number().nullable(),
  trend: z.array(z.number().nullable())
});

export const DashboardStatsSchema = z.object({
  period: MonthSchema,
  spent: MoneyStatSchema,
  income: MoneyStatSchema,
  savingsRate: PercentStatSchema,
  netWorth: MoneyStatSchema
});

export const CashflowQuerySchema = z.object({ range: DashboardRangeSchema });

export const CashflowBucketSchema = z.object({
  label: z.string(),
  incomeMinor: z.number().int().min(0),
  expenseMinor: z.number().int().min(0)
});

export const CashflowResponseSchema = z.object({
  range: DashboardRangeSchema,
  buckets: z.array(CashflowBucketSchema)
});

export const DailySpendingBucketSchema = z.object({
  date: z.coerce.date(),
  amountMinor: z.number().int().min(0)
});

export const WeeklySpendingBucketSchema = z.object({
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  amountMinor: z.number().int().min(0)
});

export const MonthlySpendingSchema = z.object({
  period: MonthSchema,
  asOf: z.coerce.date(),
  totalMinor: z.number().int().min(0),
  daily: z.array(DailySpendingBucketSchema),
  weekly: z.array(WeeklySpendingBucketSchema)
});

export const TopSpendingQuerySchema = z.object({
  range: DashboardRangeSchema,
  limit: z.coerce.number().int().min(1).max(20).default(5)
});

export const TopSpendingItemSchema = z.object({
  categoryId: CategoryIdSchema.optional(),
  name: z.string(),
  icon: z.string().optional(),
  color: z.string().optional(),
  isArchived: z.boolean(),
  /** Spend on this root category and all its descendants. Items never overlap, so they can be summed. */
  amountMinor: z.number().int().min(0),
  /** The part of `amountMinor` booked on this category itself. */
  directAmountMinor: z.number().int().min(0),
  txnCount: z.number().int().min(0),
  /** Pre-ordered descendants with spend. Their amounts are already inside `amountMinor`. */
  children: z.array(CategoryRollupNodeSchema)
});

export const SpendMixQuerySchema = z.object({ range: DashboardRangeSchema });

const SpendMixBucketSchema = z.object({
  amountMinor: z.number().int().min(0),
  pct: z.number().min(0).max(100)
});

export const SpendMixSchema = z.object({
  range: DashboardRangeSchema,
  totalMinor: z.number().int().min(0),
  essential: SpendMixBucketSchema,
  lifestyle: SpendMixBucketSchema,
  uncategorized: SpendMixBucketSchema
});

export const DashboardInvestmentItemSchema = z.object({
  assetId: AssetIdSchema,
  name: z.string(),
  kind: AssetKindSchema,
  currentValueMinor: z.number().int(),
  returnPct: z.number().nullable(),
  series: z.array(z.object({ valuedAt: z.coerce.date(), valueMinor: z.number().int() }))
});

export const DashboardInvestmentsSchema = z.object({
  items: z.array(DashboardInvestmentItemSchema)
});

export const RecurringForecastQuerySchema = z.object({ range: DashboardRangeSchema });

export const RecurringForecastUpcomingItemSchema = z.object({
  ruleId: RecurringRuleIdSchema,
  name: z.string(),
  icon: z.string().optional(),
  type: TransactionTypeSchema,
  amountMinor: z.number().int().positive(),
  nextRunAt: z.coerce.date()
});

export const RecurringForecastSchema = z.object({
  range: DashboardRangeSchema,
  inMinor: z.number().int().min(0),
  outMinor: z.number().int().min(0),
  netMinor: z.number().int(),
  upcoming: z.array(RecurringForecastUpcomingItemSchema)
});

export const DashboardPeriodQuerySchema = z.object({
  period: MonthSchema.optional()
});

export const SalaryPulseSourceSchema = z.enum(["configured", "actual_income", "none"]);

export const SalaryPulseSchema = z.object({
  period: MonthSchema,
  daysInMonth: z.number().int().min(28).max(31),
  daysElapsed: z.number().int().min(0).max(31),
  daysRemaining: z.number().int().min(0).max(31),
  salarySource: SalaryPulseSourceSchema,
  salaryMinor: z.number().int().min(0),
  actualIncomeMinor: z.number().int().min(0),
  spentMinor: z.number().int().min(0),
  investedMinor: z.number().int().min(0),
  savedMinor: z.number().int(),
  leftOfSalaryMinor: z.number().int(),
  committedRemainingMinor: z.number().int().min(0),
  freeToSpendMinor: z.number().int(),
  dailySafeSpendMinor: z.number().int().min(0),
  savingsRatePct: z.number().nullable(),
  investedRatePct: z.number().nullable(),
  spentRatePct: z.number().nullable(),
  deltas: z.object({
    spentDeltaPct: z.number().nullable(),
    investedDeltaPct: z.number().nullable(),
    savedDeltaPct: z.number().nullable()
  })
});

export const CardLatestBillSchema = z.object({
  billId: CreditCardBillIdSchema,
  amountDueMinor: z.number().int().min(0),
  paidMinor: z.number().int().min(0),
  remainingMinor: z.number().int().min(0),
  dueDate: z.coerce.date(),
  paymentStatus: BillPaymentStatusSchema
});

export const CardMonthlySpendBucketSchema = z.object({
  month: MonthSchema,
  amountMinor: z.number().int().min(0)
});

export const CardOverviewItemSchema = z.object({
  accountId: AccountIdSchema,
  name: z.string(),
  balanceMinor: z.number().int(),
  spentThisMonthMinor: z.number().int().min(0),
  prevMonthSpentMinor: z.number().int().min(0),
  deltaPct: z.number().nullable(),
  txnCount: z.number().int().min(0),
  dailySeries: z.array(DailySpendingBucketSchema),
  monthlyTrend: z.array(CardMonthlySpendBucketSchema),
  statementDay: z.number().int().min(1).max(31).nullable(),
  dueDay: z.number().int().min(1).max(31).nullable(),
  latestBill: CardLatestBillSchema.nullable()
});

export const CardsOverviewSchema = z.object({
  period: MonthSchema,
  totalCardSpendMinor: z.number().int().min(0),
  totalUnpaidBillsMinor: z.number().int().min(0),
  trendMonths: z.array(MonthSchema),
  cards: z.array(CardOverviewItemSchema)
});

export const MonthlyPacePointSchema = z.object({
  day: z.number().int().min(1).max(31),
  date: z.coerce.date(),
  dailyMinor: z.number().int().min(0),
  cumulativeMinor: z.number().int().min(0).nullable(),
  previousCumulativeMinor: z.number().int().min(0).nullable()
});

export const MonthlyPaceSchema = z.object({
  period: MonthSchema,
  previousPeriod: MonthSchema,
  daysInMonth: z.number().int().min(28).max(31),
  daysElapsed: z.number().int().min(0).max(31),
  currentTotalMinor: z.number().int().min(0),
  previousTotalMinor: z.number().int().min(0),
  previousSamePointMinor: z.number().int().min(0),
  paceDeltaPct: z.number().nullable(),
  points: z.array(MonthlyPacePointSchema)
});

export const InvestmentPulseMonthSchema = z.object({
  month: MonthSchema,
  investedMinor: z.number().int().min(0)
});

export const InvestmentAllocationItemSchema = z.object({
  kind: AssetKindSchema,
  valueMinor: z.number().int(),
  pct: z.number().min(0).max(100),
  count: z.number().int().min(0)
});

export const InvestmentPulseSchema = z.object({
  period: MonthSchema,
  investedThisMonthMinor: z.number().int().min(0),
  totalPortfolioMinor: z.number().int(),
  totalReturnPct: z.number().nullable(),
  monthly: z.array(InvestmentPulseMonthSchema),
  allocation: z.array(InvestmentAllocationItemSchema)
});

export const LifetimeIncomeStreamKeySchema = z.enum([
  "salary",
  "freelance",
  "passive",
  "refunds",
  "gifts",
  "other"
]);

export const LifetimeIncomeStreamSchema = z.object({
  key: LifetimeIncomeStreamKeySchema,
  label: z.string(),
  amountMinor: z.number().int().min(0),
  txnCount: z.number().int().min(0),
  pct: z.number().min(0).max(100)
});

export const LifetimeSalaryMonthSchema = z.object({
  month: MonthSchema,
  amountMinor: z.number().int().min(0),
  txnCount: z.number().int().min(0)
});

export const LifetimeSalaryYearSchema = z.object({
  year: z.number().int(),
  totalMinor: z.number().int().min(0),
  avgMonthlyMinor: z.number().int().min(0),
  maxMonthMinor: z.number().int().min(0),
  monthsPaid: z.number().int().min(0),
  yoyGrowthPct: z.number().nullable()
});

export const LifetimeSalaryProgressionSchema = z.object({
  totalMinor: z.number().int().min(0),
  paycheckCount: z.number().int().min(0),
  firstSalaryAt: z.coerce.date().nullable(),
  latestSalaryAt: z.coerce.date().nullable(),
  firstYearAvgMonthlyMinor: z.number().int().min(0),
  latestYearAvgMonthlyMinor: z.number().int().min(0),
  growthMultiple: z.number().nullable(),
  peakMonth: z
    .object({
      month: MonthSchema,
      amountMinor: z.number().int().min(0)
    })
    .nullable(),
  monthly: z.array(LifetimeSalaryMonthSchema),
  yearly: z.array(LifetimeSalaryYearSchema)
});

export const LifetimeFreelanceYearSchema = z.object({
  year: z.number().int(),
  totalMinor: z.number().int().min(0),
  paymentCount: z.number().int().min(0)
});

export const LifetimeFreelanceSchema = z.object({
  totalMinor: z.number().int().min(0),
  paymentCount: z.number().int().min(0),
  avgPaymentMinor: z.number().int().min(0),
  largestPaymentMinor: z.number().int().min(0),
  shareOfEarnedPct: z.number().nullable(),
  firstAt: z.coerce.date().nullable(),
  lastAt: z.coerce.date().nullable(),
  yearly: z.array(LifetimeFreelanceYearSchema)
});

export const LifetimeYearRowSchema = z.object({
  year: z.number().int(),
  earnedMinor: z.number().int().min(0),
  salaryMinor: z.number().int().min(0),
  freelanceMinor: z.number().int().min(0),
  spentMinor: z.number().int().min(0),
  investedMinor: z.number().int().min(0),
  savedMinor: z.number().int(),
  savingsRatePct: z.number().nullable(),
  txnCount: z.number().int().min(0)
});

export const LifetimeCategoryStatSchema = z.object({
  categoryId: CategoryIdSchema.optional(),
  name: z.string(),
  color: z.string().optional(),
  amountMinor: z.number().int().min(0),
  txnCount: z.number().int().min(0),
  pctOfSpent: z.number().min(0).max(100)
});

export const LifetimeHabitStatSchema = z.object({
  categoryId: CategoryIdSchema.optional(),
  name: z.string(),
  amountMinor: z.number().int().min(0),
  txnCount: z.number().int().min(0),
  avgTxnMinor: z.number().int().min(0)
});

export const LifetimeRecordsSchema = z.object({
  bestEarningYear: z
    .object({
      year: z.number().int(),
      amountMinor: z.number().int().min(0)
    })
    .nullable(),
  bestSavingsYear: z
    .object({
      year: z.number().int(),
      savedMinor: z.number().int(),
      savingsRatePct: z.number().nullable()
    })
    .nullable(),
  bestEarningMonth: z
    .object({
      month: MonthSchema,
      amountMinor: z.number().int().min(0)
    })
    .nullable(),
  biggestExpenseMonth: z
    .object({
      month: MonthSchema,
      amountMinor: z.number().int().min(0)
    })
    .nullable(),
  biggestSingleExpense: z
    .object({
      description: z.string(),
      categoryName: z.string(),
      amountMinor: z.number().int().min(0),
      occurredAt: z.coerce.date()
    })
    .nullable()
});

export const LifetimeStatsSchema = z.object({
  span: z.object({
    firstTxnAt: z.coerce.date().nullable(),
    lastTxnAt: z.coerce.date().nullable(),
    totalTransactions: z.number().int().min(0),
    activeMonths: z.number().int().min(0),
    activeYears: z.number().int().min(0)
  }),
  totals: z.object({
    earnedMinor: z.number().int().min(0),
    spentMinor: z.number().int().min(0),
    investedMinor: z.number().int().min(0),
    savedMinor: z.number().int(),
    savingsRatePct: z.number().nullable(),
    investedRatePct: z.number().nullable(),
    salaryMinor: z.number().int().min(0),
    freelanceMinor: z.number().int().min(0),
    passiveMinor: z.number().int().min(0),
    otherIncomeMinor: z.number().int().min(0),
    currentNetWorthMinor: z.number().int()
  }),
  salaryProgression: LifetimeSalaryProgressionSchema,
  freelance: LifetimeFreelanceSchema,
  incomeStreams: z.array(LifetimeIncomeStreamSchema),
  yearly: z.array(LifetimeYearRowSchema),
  topCategories: z.array(LifetimeCategoryStatSchema),
  mostFrequentCategories: z.array(LifetimeHabitStatSchema),
  records: LifetimeRecordsSchema
});

export const SpendingQuoteCategorySchema = z.enum([
  "impulse_control",
  "mindset",
  "compounding",
  "lifestyle_creep",
  "opportunity_cost",
  "budgeting"
]);

export const SpendingQuoteItemSchema = z.object({
  id: z.string().min(1),
  quote: z.string().min(1),
  author: z.string().min(1),
  category: SpendingQuoteCategorySchema,
  actionTip: z.string().min(1),
  estimatedMonthlyImpactNote: z.string().min(1)
});

export const SpendingQuotesContextSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  topDrainCategory: z.string().nullable(),
  topDrainMinor: z.number().int().min(0),
  savingsRatePct: z.number().nullable(),
  sampleMonthlyCutMinor: z.number().int().min(0),
  sampleTenYearCorpusMinor: z.number().int().min(0)
});

export const SpendingQuotesResponseSchema = z.object({
  featured: SpendingQuoteItemSchema,
  quotes: z.array(SpendingQuoteItemSchema).min(1),
  context: SpendingQuotesContextSchema
});

export type DashboardRange = z.infer<typeof DashboardRangeSchema>;
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;
export type RecentActivityQuery = z.infer<typeof RecentActivityQuerySchema>;
export type RecentActivityItem = z.infer<typeof RecentActivityItemSchema>;
export type DashboardStatsQuery = z.infer<typeof DashboardStatsQuerySchema>;
export type DashboardStats = z.infer<typeof DashboardStatsSchema>;
export type CashflowQuery = z.infer<typeof CashflowQuerySchema>;
export type CashflowBucket = z.infer<typeof CashflowBucketSchema>;
export type CashflowResponse = z.infer<typeof CashflowResponseSchema>;
export type DailySpendingBucket = z.infer<typeof DailySpendingBucketSchema>;
export type WeeklySpendingBucket = z.infer<typeof WeeklySpendingBucketSchema>;
export type MonthlySpending = z.infer<typeof MonthlySpendingSchema>;
export type TopSpendingQuery = z.infer<typeof TopSpendingQuerySchema>;
export type TopSpendingItem = z.infer<typeof TopSpendingItemSchema>;
export type SpendMixQuery = z.infer<typeof SpendMixQuerySchema>;
export type SpendMix = z.infer<typeof SpendMixSchema>;
export type DashboardInvestmentItem = z.infer<typeof DashboardInvestmentItemSchema>;
export type DashboardInvestments = z.infer<typeof DashboardInvestmentsSchema>;
export type RecurringForecastQuery = z.infer<typeof RecurringForecastQuerySchema>;
export type RecurringForecastUpcomingItem = z.infer<typeof RecurringForecastUpcomingItemSchema>;
export type RecurringForecast = z.infer<typeof RecurringForecastSchema>;
export type DashboardPeriodQuery = z.infer<typeof DashboardPeriodQuerySchema>;
export type SalaryPulseSource = z.infer<typeof SalaryPulseSourceSchema>;
export type SalaryPulse = z.infer<typeof SalaryPulseSchema>;
export type CardLatestBill = z.infer<typeof CardLatestBillSchema>;
export type CardMonthlySpendBucket = z.infer<typeof CardMonthlySpendBucketSchema>;
export type CardOverviewItem = z.infer<typeof CardOverviewItemSchema>;
export type CardsOverview = z.infer<typeof CardsOverviewSchema>;
export type MonthlyPacePoint = z.infer<typeof MonthlyPacePointSchema>;
export type MonthlyPace = z.infer<typeof MonthlyPaceSchema>;
export type InvestmentPulseMonth = z.infer<typeof InvestmentPulseMonthSchema>;
export type InvestmentAllocationItem = z.infer<typeof InvestmentAllocationItemSchema>;
export type InvestmentPulse = z.infer<typeof InvestmentPulseSchema>;
export type LifetimeIncomeStreamKey = z.infer<typeof LifetimeIncomeStreamKeySchema>;
export type LifetimeIncomeStream = z.infer<typeof LifetimeIncomeStreamSchema>;
export type LifetimeSalaryMonth = z.infer<typeof LifetimeSalaryMonthSchema>;
export type LifetimeSalaryYear = z.infer<typeof LifetimeSalaryYearSchema>;
export type LifetimeSalaryProgression = z.infer<typeof LifetimeSalaryProgressionSchema>;
export type LifetimeFreelanceYear = z.infer<typeof LifetimeFreelanceYearSchema>;
export type LifetimeFreelance = z.infer<typeof LifetimeFreelanceSchema>;
export type LifetimeYearRow = z.infer<typeof LifetimeYearRowSchema>;
export type LifetimeCategoryStat = z.infer<typeof LifetimeCategoryStatSchema>;
export type LifetimeHabitStat = z.infer<typeof LifetimeHabitStatSchema>;
export type LifetimeRecords = z.infer<typeof LifetimeRecordsSchema>;
export type LifetimeStats = z.infer<typeof LifetimeStatsSchema>;
export type SpendingQuoteCategory = z.infer<typeof SpendingQuoteCategorySchema>;
export type SpendingQuoteItem = z.infer<typeof SpendingQuoteItemSchema>;
export type SpendingQuotesContext = z.infer<typeof SpendingQuotesContextSchema>;
export type SpendingQuotesResponse = z.infer<typeof SpendingQuotesResponseSchema>;
