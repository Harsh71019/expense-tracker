import { z } from "zod";

export const MIN_RETIREMENT_HORIZON_YEARS = 1;
export const MAX_RETIREMENT_HORIZON_YEARS = 50;
export const MAX_RETIREMENT_RETURN_BPS = 3_000;
export const MAX_RETIREMENT_INFLATION_BPS = 2_000;
export const MAX_RETIREMENT_STEP_UP_BPS = 3_000;
export const MIN_RETIREMENT_PASSIVE_YIELD_BPS = 100;
export const MAX_RETIREMENT_PASSIVE_YIELD_BPS = 2_000;

const NonNegativeMinorSchema = z
  .number()
  .int("Money must be an integer number of paise.")
  .min(0, "Money cannot be negative.")
  .max(Number.MAX_SAFE_INTEGER, "Money exceeds the supported paise range.");

export const RetirementPresetIdSchema = z.enum(["conservative", "balanced", "growth"]);
export const RetirementSalarySourceSchema = z.enum(["configured", "actual_income", "none"]);
export const RetirementMilestoneCategorySchema = z.enum([
  "tech",
  "vehicle",
  "home",
  "lifestyle",
  "custom"
]);

export const RetirementCustomMilestoneSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  category: RetirementMilestoneCategorySchema.default("custom"),
  priceMinor: z
    .number()
    .int("Money must be an integer number of paise.")
    .min(1, "Price must be greater than zero.")
    .max(Number.MAX_SAFE_INTEGER, "Money exceeds the supported paise range.")
});

export const RetirementPresetSchema = z.object({
  id: RetirementPresetIdSchema,
  label: z.string().min(1),
  description: z.string().min(1),
  expectedReturnBps: z.number().int().min(0).max(MAX_RETIREMENT_RETURN_BPS),
  inflationBps: z.number().int().min(0).max(MAX_RETIREMENT_INFLATION_BPS),
  passiveYieldBps: z
    .number()
    .int()
    .min(MIN_RETIREMENT_PASSIVE_YIELD_BPS)
    .max(MAX_RETIREMENT_PASSIVE_YIELD_BPS),
  annualStepUpBps: z.number().int().min(0).max(MAX_RETIREMENT_STEP_UP_BPS)
});

export const RetirementSimulateRequestSchema = z.strictObject({
  netMonthlySalaryMinor: NonNegativeMinorSchema,
  monthlySavingsMinor: NonNegativeMinorSchema,
  currentCorpusMinor: NonNegativeMinorSchema,
  horizonYears: z
    .number()
    .int("Horizon must be a whole number of years.")
    .min(MIN_RETIREMENT_HORIZON_YEARS)
    .max(MAX_RETIREMENT_HORIZON_YEARS),
  expectedReturnBps: z.number().int().min(0).max(MAX_RETIREMENT_RETURN_BPS),
  inflationBps: z.number().int().min(0).max(MAX_RETIREMENT_INFLATION_BPS),
  annualStepUpBps: z.number().int().min(0).max(MAX_RETIREMENT_STEP_UP_BPS),
  passiveYieldBps: z
    .number()
    .int()
    .min(MIN_RETIREMENT_PASSIVE_YIELD_BPS)
    .max(MAX_RETIREMENT_PASSIVE_YIELD_BPS),
  targetMonthlyExpenseMinor: NonNegativeMinorSchema,
  customMilestones: z.array(RetirementCustomMilestoneSchema).max(10).optional()
});

export const RetirementBaselineSchema = z.object({
  salarySource: RetirementSalarySourceSchema,
  netMonthlySalaryMinor: NonNegativeMinorSchema,
  annualIncrementBps: z.number().int().min(0).max(MAX_RETIREMENT_STEP_UP_BPS).nullable(),
  currentInvestedCorpusMinor: NonNegativeMinorSchema,
  currentNetWorthMinor: z.number().int(),
  essentialMonthlyBurnMinor: NonNegativeMinorSchema,
  averageMonthlySpendMinor: NonNegativeMinorSchema,
  observedMonthlySavingsMinor: z.number().int(),
  observedSavingsRatePct: z.number().nullable(),
  suggestedSimulation: RetirementSimulateRequestSchema,
  presets: z.array(RetirementPresetSchema).min(1),
  asOf: z.coerce.date()
});

export const RetirementYearPointSchema = z.object({
  year: z.number().int().min(1).max(MAX_RETIREMENT_HORIZON_YEARS),
  monthlySavingsMinor: NonNegativeMinorSchema,
  annualSavingsMinor: NonNegativeMinorSchema,
  cumulativeContributedMinor: NonNegativeMinorSchema,
  cumulativeReturnsMinor: NonNegativeMinorSchema,
  endingCorpusNominalMinor: NonNegativeMinorSchema,
  endingCorpusRealMinor: NonNegativeMinorSchema,
  monthlyPassiveIncomeNominalMinor: NonNegativeMinorSchema,
  monthlyPassiveIncomeRealMinor: NonNegativeMinorSchema,
  annualPassiveIncomeNominalMinor: NonNegativeMinorSchema,
  annualPassiveIncomeRealMinor: NonNegativeMinorSchema,
  inflationAdjustedMonthlyExpenseMinor: NonNegativeMinorSchema,
  expenseCoveragePct: z.number().min(0)
});

export const RetirementRateComparisonSchema = z.object({
  savingsRatePct: z.number().int().min(5).max(90),
  startingMonthlySavingsMinor: NonNegativeMinorSchema,
  finalCorpusNominalMinor: NonNegativeMinorSchema,
  finalCorpusRealMinor: NonNegativeMinorSchema,
  monthlyPassiveIncomeNominalMinor: NonNegativeMinorSchema,
  monthlyPassiveIncomeRealMinor: NonNegativeMinorSchema,
  yearsToFinancialIndependence: z.number().int().min(0).nullable()
});

export const RetirementSummarySchema = z.object({
  savingsRateOfSalaryPct: z.number().nullable(),
  firstYearSavingsMinor: NonNegativeMinorSchema,
  totalContributedMinor: NonNegativeMinorSchema,
  startingCorpusMinor: NonNegativeMinorSchema,
  totalReturnsMinor: NonNegativeMinorSchema,
  finalCorpusNominalMinor: NonNegativeMinorSchema,
  finalCorpusRealMinor: NonNegativeMinorSchema,
  monthlyPassiveIncomeNominalMinor: NonNegativeMinorSchema,
  monthlyPassiveIncomeRealMinor: NonNegativeMinorSchema,
  annualPassiveIncomeNominalMinor: NonNegativeMinorSchema,
  annualPassiveIncomeRealMinor: NonNegativeMinorSchema,
  targetMonthlyExpenseNominalAtHorizonMinor: NonNegativeMinorSchema,
  requiredCorpusForExpenseNominalMinor: NonNegativeMinorSchema,
  requiredCorpusForExpenseRealMinor: NonNegativeMinorSchema,
  expenseCoveragePct: z.number().min(0),
  yearsToFinancialIndependence: z.number().int().min(0).nullable(),
  canRetireWithinHorizon: z.boolean(),
  costOfWaitingThreeYearsCorpusDiffMinor: NonNegativeMinorSchema
});

export const RetirementAssumptionsSchema = z.object({
  rateConvention: z.literal("nominal_annual_compounded_monthly"),
  inflationAdjustment: z.literal("annual_discount_factor"),
  withdrawalTiming: z.literal("beginning_of_retirement_year"),
  limitations: z.array(z.string())
});

export const RetirementMilestoneResultSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: RetirementMilestoneCategorySchema,
  tierLabel: z.string().min(1),
  priceMinor: NonNegativeMinorSchema,
  isCustom: z.boolean(),
  unlockedNow: z.boolean(),
  unlockMonths: z.number().int().min(0).nullable(),
  unlockCalendarYear: z.number().int().nullable(),
  unlockCalendarMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .nullable(),
  progressNowPct: z.number().min(0),
  affordableAtHorizon: z.boolean()
});

export const RetirementPurchasingPowerTierSchema = z.object({
  category: z.enum(["tech", "vehicle", "home"]),
  bestNow: z.string().nullable(),
  bestInThreeYears: z.string().nullable(),
  bestInFiveYears: z.string().nullable(),
  bestAtHorizon: z.string().nullable()
});

export const RetirementSimulateResponseSchema = z.object({
  input: RetirementSimulateRequestSchema,
  summary: RetirementSummarySchema,
  yearlySeries: z.array(RetirementYearPointSchema),
  savingsRateMatrix: z.array(RetirementRateComparisonSchema),
  milestones: z.array(RetirementMilestoneResultSchema),
  purchasingPowerSummary: z.array(RetirementPurchasingPowerTierSchema),
  formulaVersion: z.number().int().min(1),
  assumptions: RetirementAssumptionsSchema
});

export type RetirementPresetId = z.infer<typeof RetirementPresetIdSchema>;
export type RetirementPreset = z.infer<typeof RetirementPresetSchema>;
export type RetirementSalarySource = z.infer<typeof RetirementSalarySourceSchema>;
export type RetirementMilestoneCategory = z.infer<typeof RetirementMilestoneCategorySchema>;
export type RetirementCustomMilestone = z.infer<typeof RetirementCustomMilestoneSchema>;
export type RetirementSimulateRequest = z.infer<typeof RetirementSimulateRequestSchema>;
export type RetirementBaseline = z.infer<typeof RetirementBaselineSchema>;
export type RetirementYearPoint = z.infer<typeof RetirementYearPointSchema>;
export type RetirementRateComparison = z.infer<typeof RetirementRateComparisonSchema>;
export type RetirementSummary = z.infer<typeof RetirementSummarySchema>;
export type RetirementAssumptions = z.infer<typeof RetirementAssumptionsSchema>;
export type RetirementMilestoneResult = z.infer<typeof RetirementMilestoneResultSchema>;
export type RetirementPurchasingPowerTier = z.infer<typeof RetirementPurchasingPowerTierSchema>;
export type RetirementSimulateResponse = z.infer<typeof RetirementSimulateResponseSchema>;
