import {
  parseSafeIntegerMinor,
  RetirementSimulateResponseSchema,
  type RetirementMilestoneCategory,
  type RetirementMilestoneResult,
  type RetirementPreset,
  type RetirementPurchasingPowerTier,
  type RetirementRateComparison,
  type RetirementSimulateRequest,
  type RetirementSimulateResponse,
  type RetirementYearPoint
} from "@treasury-ops/shared";

import { toISTMonth } from "../common/time/ist.js";

/**
 * Pure BigInt fixed-point retirement corpus and passive-income projection engine.
 *
 * Units:
 * - Money: integer paise (`*Minor`)
 * - Rates: integer basis points (`*Bps`, 10_000 bps = 100%)
 * - Precision: monthly compounding operates in picopaisa (`10^-12` paisa) via BigInt
 *   so floating-point rounding never enters money math.
 */

export const RETIREMENT_FORMULA_VERSION = 1;

const SCALE = 1_000_000_000_000n;
const BPS_DENOMINATOR = 10_000n;
const MONTHS_PER_YEAR = 12n;
const MONTHLY_BPS_DENOMINATOR = BPS_DENOMINATOR * MONTHS_PER_YEAR; // 120_000n
const COMPARISON_SAVINGS_RATES = [10, 20, 30, 40, 50, 60] as const;
const DELAY_COMPARISON_YEARS = 3;

export const RETIREMENT_PRESETS: readonly RetirementPreset[] = [
  {
    id: "conservative",
    label: "Conservative",
    description: "Debt-heavy allocation (8.5% return, 6% inflation, 5% yield, 5% step-up)",
    expectedReturnBps: 850,
    inflationBps: 600,
    passiveYieldBps: 500,
    annualStepUpBps: 500
  },
  {
    id: "balanced",
    label: "Balanced",
    description: "Hybrid equity + debt (12% return, 6% inflation, 4% safe withdrawal, 5% step-up)",
    expectedReturnBps: 1_200,
    inflationBps: 600,
    passiveYieldBps: 400,
    annualStepUpBps: 500
  },
  {
    id: "growth",
    label: "Growth",
    description: "Equity-oriented SIP (14% return, 6% inflation, 4% safe withdrawal, 8% step-up)",
    expectedReturnBps: 1_400,
    inflationBps: 600,
    passiveYieldBps: 400,
    annualStepUpBps: 800
  }
] as const;

type CatalogMilestone = Readonly<{
  id: string;
  name: string;
  category: RetirementMilestoneCategory;
  tierLabel: string;
  priceMinor: number;
}>;

export const RETIREMENT_MILESTONE_CATALOG: readonly CatalogMilestone[] = [
  {
    id: "tech-laptop",
    name: "Console / Creator Laptop",
    category: "tech",
    tierLabel: "Entry Tech",
    priceMinor: 7_500_000
  },
  {
    id: "tech-gaming-pc",
    name: "High-End RTX Gaming PC",
    category: "tech",
    tierLabel: "Good Gaming PC",
    priceMinor: 20_000_000
  },
  {
    id: "tech-dream-rig",
    name: "4K RTX 5090 + OLED Battlestation",
    category: "tech",
    tierLabel: "Dream Battlestation",
    priceMinor: 40_000_000
  },
  {
    id: "vehicle-scooter",
    name: "EV Scooter / Commuter Bike",
    category: "vehicle",
    tierLabel: "Two-Wheeler",
    priceMinor: 15_000_000
  },
  {
    id: "vehicle-hatchback",
    name: "Compact Hatchback / Sedan",
    category: "vehicle",
    tierLabel: "Hatchback / Sedan",
    priceMinor: 90_000_000
  },
  {
    id: "vehicle-suv",
    name: "Mid-Size SUV (Creta / XUV700 class)",
    category: "vehicle",
    tierLabel: "Mid-Size SUV",
    priceMinor: 180_000_000
  },
  {
    id: "vehicle-premium",
    name: "Premium SUV / Entry Luxury",
    category: "vehicle",
    tierLabel: "Premium Car",
    priceMinor: 380_000_000
  },
  {
    id: "vehicle-luxury",
    name: "Luxury Sedan / Performance EV",
    category: "vehicle",
    tierLabel: "Luxury Car",
    priceMinor: 650_000_000
  },
  {
    id: "home-downpayment",
    name: "2BHK Home Down-Payment (20%)",
    category: "home",
    tierLabel: "Home Down-Payment",
    priceMinor: 220_000_000
  },
  {
    id: "home-1bhk",
    name: "1BHK / Studio Flat Outright",
    category: "home",
    tierLabel: "1BHK Flat",
    priceMinor: 550_000_000
  },
  {
    id: "home-2bhk",
    name: "2BHK Apartment Outright",
    category: "home",
    tierLabel: "2BHK Home",
    priceMinor: 1_100_000_000
  },
  {
    id: "home-3bhk",
    name: "3BHK / Premium Home Outright",
    category: "home",
    tierLabel: "3BHK Home",
    priceMinor: 2_250_000_000
  },
  {
    id: "home-villa",
    name: "Independent Villa / Penthouse",
    category: "home",
    tierLabel: "Villa / Penthouse",
    priceMinor: 4_500_000_000
  },
  {
    id: "lifestyle-trip",
    name: "Dream Japan / Europe Trip",
    category: "lifestyle",
    tierLabel: "Global Trip",
    priceMinor: 35_000_000
  }
] as const;

function addMonthsToISTMonth(baseMonth: string, offsetMonths: number): string {
  const [yPart, mPart] = baseMonth.split("-");
  const date = new Date(Date.UTC(Number(yPart), Number(mPart) - 1 + offsetMonths, 1));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function divideBigIntHalfUp(numerator: bigint, divisor: bigint): bigint {
  return (numerator + divisor / 2n) / divisor;
}

function scaleMinorHalfUp(amountMinor: number, multiplier: bigint, divisor: bigint): number {
  const scaled = divideBigIntHalfUp(BigInt(amountMinor) * multiplier, divisor);
  return parseSafeIntegerMinor(scaled);
}

function powBigInt(base: bigint, exponent: number): bigint {
  let result = 1n;
  let current = base;
  let exp = exponent;
  while (exp > 0) {
    if (exp % 2 === 1) {
      result *= current;
    }
    exp = Math.floor(exp / 2);
    if (exp > 0) {
      current *= current;
    }
  }
  return result;
}

function applyAnnualCompoundFactor(
  amountMinor: number,
  annualBps: number,
  years: number,
  direction: "inflate" | "deflate"
): number {
  if (amountMinor === 0 || annualBps === 0 || years === 0) return amountMinor;
  const factorNum = powBigInt(BPS_DENOMINATOR + BigInt(annualBps), years);
  const factorDen = powBigInt(BPS_DENOMINATOR, years);
  const scaled =
    direction === "inflate"
      ? divideBigIntHalfUp(BigInt(amountMinor) * factorNum, factorDen)
      : divideBigIntHalfUp(BigInt(amountMinor) * factorDen, factorNum);
  return parseSafeIntegerMinor(scaled);
}

function computeExpenseCoveragePct(
  monthlyPassiveIncomeNominalMinor: number,
  inflationAdjustedMonthlyExpenseMinor: number
): number {
  if (inflationAdjustedMonthlyExpenseMinor <= 0) {
    return monthlyPassiveIncomeNominalMinor > 0 ? 100 : 0;
  }
  const basisPoints = divideBigIntHalfUp(
    BigInt(monthlyPassiveIncomeNominalMinor) * BPS_DENOMINATOR,
    BigInt(inflationAdjustedMonthlyExpenseMinor)
  );
  return Number(basisPoints) / 100;
}

type MilestoneSpec = Readonly<{
  id: string;
  name: string;
  category: RetirementMilestoneCategory;
  tierLabel: string;
  priceMinor: number;
  isCustom: boolean;
}>;

type PathSimulationResult = Readonly<{
  yearlySeries: readonly RetirementYearPoint[];
  totalNewContributedMinor: number;
  yearsToFinancialIndependence: number | null;
  milestoneUnlockMonths: readonly (number | null)[];
}>;

function simulateSavingsPath(
  params: Readonly<{
    initialCorpusMinor: number;
    startingMonthlySavingsMinor: number;
    horizonYears: number;
    expectedReturnBps: number;
    inflationBps: number;
    annualStepUpBps: number;
    passiveYieldBps: number;
    targetMonthlyExpenseMinor: number;
    contributionDelayYears: number;
    milestones?: readonly MilestoneSpec[];
  }>
): PathSimulationResult {
  const {
    initialCorpusMinor,
    startingMonthlySavingsMinor,
    horizonYears,
    expectedReturnBps,
    inflationBps,
    annualStepUpBps,
    passiveYieldBps,
    targetMonthlyExpenseMinor,
    contributionDelayYears,
    milestones = []
  } = params;

  const returnBpsBig = BigInt(expectedReturnBps);
  const inflationBpsBig = BigInt(inflationBps);
  const passiveYieldBpsBig = BigInt(passiveYieldBps);

  // Track inflation-adjusted milestone price month by month in BigInt picopaisa
  const milestoneTargetsScaled = milestones.map((item) => BigInt(item.priceMinor) * SCALE);
  const milestoneUnlockMonths: (number | null)[] = milestones.map((item) =>
    initialCorpusMinor >= item.priceMinor ? 0 : null
  );

  // Check if starting corpus already produces enough monthly passive income at year 0
  const initialMonthlyPassive = scaleMinorHalfUp(
    initialCorpusMinor,
    passiveYieldBpsBig,
    MONTHLY_BPS_DENOMINATOR
  );
  let yearsToFi: number | null =
    targetMonthlyExpenseMinor > 0 && initialMonthlyPassive >= targetMonthlyExpenseMinor ? 0 : null;

  let corpusScaled = BigInt(initialCorpusMinor) * SCALE;
  let cumulativeNewContributedBig = 0n;
  const yearlySeries: RetirementYearPoint[] = [];

  for (let year = 1; year <= horizonYears; year++) {
    const isDelayed = year <= contributionDelayYears;
    const activeSavingYearIndex = year - contributionDelayYears - 1;
    const monthlySavingsMinor = isDelayed
      ? 0
      : applyAnnualCompoundFactor(
          startingMonthlySavingsMinor,
          annualStepUpBps,
          activeSavingYearIndex,
          "inflate"
        );
    const monthlySavingsScaled = BigInt(monthlySavingsMinor) * SCALE;

    for (let month = 1; month <= 12; month++) {
      const interestScaled = divideBigIntHalfUp(
        corpusScaled * returnBpsBig,
        MONTHLY_BPS_DENOMINATOR
      );
      corpusScaled = corpusScaled + interestScaled + monthlySavingsScaled;

      const totalMonth = (year - 1) * 12 + month;
      for (let i = 0; i < milestones.length; i++) {
        const target = milestoneTargetsScaled[i];
        if (target === undefined) continue;
        const nextTarget =
          inflationBps > 0
            ? target + divideBigIntHalfUp(target * inflationBpsBig, MONTHLY_BPS_DENOMINATOR)
            : target;
        milestoneTargetsScaled[i] = nextTarget;
        if (milestoneUnlockMonths[i] === null && corpusScaled >= nextTarget) {
          milestoneUnlockMonths[i] = totalMonth;
        }
      }
    }

    const annualSavingsBig = BigInt(monthlySavingsMinor) * MONTHS_PER_YEAR;
    cumulativeNewContributedBig += annualSavingsBig;

    const endingCorpusNominalMinor = parseSafeIntegerMinor(divideBigIntHalfUp(corpusScaled, SCALE));
    const cumulativeContributedMinor = parseSafeIntegerMinor(
      BigInt(initialCorpusMinor) + cumulativeNewContributedBig
    );
    const cumulativeReturnsMinor = Math.max(
      0,
      endingCorpusNominalMinor - cumulativeContributedMinor
    );
    const endingCorpusRealMinor = applyAnnualCompoundFactor(
      endingCorpusNominalMinor,
      inflationBps,
      year,
      "deflate"
    );

    const annualPassiveIncomeNominalMinor = scaleMinorHalfUp(
      endingCorpusNominalMinor,
      passiveYieldBpsBig,
      BPS_DENOMINATOR
    );
    const monthlyPassiveIncomeNominalMinor = scaleMinorHalfUp(
      endingCorpusNominalMinor,
      passiveYieldBpsBig,
      MONTHLY_BPS_DENOMINATOR
    );
    const annualPassiveIncomeRealMinor = scaleMinorHalfUp(
      endingCorpusRealMinor,
      passiveYieldBpsBig,
      BPS_DENOMINATOR
    );
    const monthlyPassiveIncomeRealMinor = scaleMinorHalfUp(
      endingCorpusRealMinor,
      passiveYieldBpsBig,
      MONTHLY_BPS_DENOMINATOR
    );
    const inflationAdjustedMonthlyExpenseMinor = applyAnnualCompoundFactor(
      targetMonthlyExpenseMinor,
      inflationBps,
      year,
      "inflate"
    );
    const expenseCoveragePct = computeExpenseCoveragePct(
      monthlyPassiveIncomeNominalMinor,
      inflationAdjustedMonthlyExpenseMinor
    );

    if (
      yearsToFi === null &&
      targetMonthlyExpenseMinor > 0 &&
      monthlyPassiveIncomeNominalMinor >= inflationAdjustedMonthlyExpenseMinor
    ) {
      yearsToFi = year;
    }

    yearlySeries.push({
      year,
      monthlySavingsMinor,
      annualSavingsMinor: parseSafeIntegerMinor(annualSavingsBig),
      cumulativeContributedMinor,
      cumulativeReturnsMinor,
      endingCorpusNominalMinor,
      endingCorpusRealMinor,
      monthlyPassiveIncomeNominalMinor,
      monthlyPassiveIncomeRealMinor,
      annualPassiveIncomeNominalMinor,
      annualPassiveIncomeRealMinor,
      inflationAdjustedMonthlyExpenseMinor,
      expenseCoveragePct
    });
  }

  return {
    yearlySeries,
    totalNewContributedMinor: parseSafeIntegerMinor(cumulativeNewContributedBig),
    yearsToFinancialIndependence: yearsToFi,
    milestoneUnlockMonths
  };
}

function bestTierWithinMonths(
  milestones: readonly RetirementMilestoneResult[],
  category: "tech" | "vehicle" | "home",
  maxMonths: number | null
): string | null {
  const eligible = milestones.filter((item) => {
    if (item.category !== category || item.isCustom || item.unlockMonths === null) return false;
    return maxMonths === null ? true : item.unlockMonths <= maxMonths;
  });
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => b.priceMinor - a.priceMinor);
  return eligible[0]?.name ?? null;
}

export function simulateRetirement(
  input: RetirementSimulateRequest,
  asOf: Date = new Date()
): RetirementSimulateResponse {
  const baseISTMonth = toISTMonth(asOf);
  const milestoneSpecs: MilestoneSpec[] = [
    ...RETIREMENT_MILESTONE_CATALOG.map((item) => ({ ...item, isCustom: false })),
    ...(input.customMilestones ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      tierLabel: item.name,
      priceMinor: item.priceMinor,
      isCustom: true
    }))
  ];

  const mainPath = simulateSavingsPath({
    initialCorpusMinor: input.currentCorpusMinor,
    startingMonthlySavingsMinor: input.monthlySavingsMinor,
    horizonYears: input.horizonYears,
    expectedReturnBps: input.expectedReturnBps,
    inflationBps: input.inflationBps,
    annualStepUpBps: input.annualStepUpBps,
    passiveYieldBps: input.passiveYieldBps,
    targetMonthlyExpenseMinor: input.targetMonthlyExpenseMinor,
    contributionDelayYears: 0,
    milestones: milestoneSpecs
  });

  const lastPoint = mainPath.yearlySeries[mainPath.yearlySeries.length - 1];
  const firstPoint = mainPath.yearlySeries[0];
  if (lastPoint === undefined || firstPoint === undefined) {
    throw new Error("Retirement simulation must produce at least one yearly point.");
  }

  // Cost of waiting 3 years (existing corpus keeps compounding, new savings start in year 4)
  const delayYears = Math.min(DELAY_COMPARISON_YEARS, input.horizonYears);
  const delayedPath = simulateSavingsPath({
    initialCorpusMinor: input.currentCorpusMinor,
    startingMonthlySavingsMinor: input.monthlySavingsMinor,
    horizonYears: input.horizonYears,
    expectedReturnBps: input.expectedReturnBps,
    inflationBps: input.inflationBps,
    annualStepUpBps: input.annualStepUpBps,
    passiveYieldBps: input.passiveYieldBps,
    targetMonthlyExpenseMinor: input.targetMonthlyExpenseMinor,
    contributionDelayYears: delayYears
  });
  const delayedFinalNominal =
    delayedPath.yearlySeries[delayedPath.yearlySeries.length - 1]?.endingCorpusNominalMinor ??
    lastPoint.endingCorpusNominalMinor;
  const costOfWaitingThreeYearsCorpusDiffMinor = Math.max(
    0,
    lastPoint.endingCorpusNominalMinor - delayedFinalNominal
  );

  // Required corpus for target monthly expense (annualized expense / passive yield)
  const requiredCorpusForExpenseRealMinor = scaleMinorHalfUp(
    input.targetMonthlyExpenseMinor,
    MONTHLY_BPS_DENOMINATOR,
    BigInt(input.passiveYieldBps)
  );
  const requiredCorpusForExpenseNominalMinor = scaleMinorHalfUp(
    lastPoint.inflationAdjustedMonthlyExpenseMinor,
    MONTHLY_BPS_DENOMINATOR,
    BigInt(input.passiveYieldBps)
  );

  const savingsRateOfSalaryPct =
    input.netMonthlySalaryMinor > 0
      ? Number(
          divideBigIntHalfUp(
            BigInt(input.monthlySavingsMinor) * BPS_DENOMINATOR,
            BigInt(input.netMonthlySalaryMinor)
          )
        ) / 100
      : null;

  const savingsRateMatrix: RetirementRateComparison[] =
    input.netMonthlySalaryMinor > 0
      ? COMPARISON_SAVINGS_RATES.map((ratePct) => {
          const startingMonthly = scaleMinorHalfUp(
            input.netMonthlySalaryMinor,
            BigInt(ratePct),
            100n
          );
          const scenario = simulateSavingsPath({
            initialCorpusMinor: input.currentCorpusMinor,
            startingMonthlySavingsMinor: startingMonthly,
            horizonYears: input.horizonYears,
            expectedReturnBps: input.expectedReturnBps,
            inflationBps: input.inflationBps,
            annualStepUpBps: input.annualStepUpBps,
            passiveYieldBps: input.passiveYieldBps,
            targetMonthlyExpenseMinor: input.targetMonthlyExpenseMinor,
            contributionDelayYears: 0
          });
          const endPoint = scenario.yearlySeries[scenario.yearlySeries.length - 1];
          if (endPoint === undefined) {
            throw new Error("Comparison scenario produced no yearly points.");
          }
          return {
            savingsRatePct: ratePct,
            startingMonthlySavingsMinor: startingMonthly,
            finalCorpusNominalMinor: endPoint.endingCorpusNominalMinor,
            finalCorpusRealMinor: endPoint.endingCorpusRealMinor,
            monthlyPassiveIncomeNominalMinor: endPoint.monthlyPassiveIncomeNominalMinor,
            monthlyPassiveIncomeRealMinor: endPoint.monthlyPassiveIncomeRealMinor,
            yearsToFinancialIndependence: scenario.yearsToFinancialIndependence
          };
        })
      : [];

  const milestones: RetirementMilestoneResult[] = milestoneSpecs.map((spec, idx) => {
    const unlockMonths = mainPath.milestoneUnlockMonths[idx] ?? null;
    const unlockCalendarMonth =
      unlockMonths !== null ? addMonthsToISTMonth(baseISTMonth, unlockMonths) : null;
    const unlockCalendarYear =
      unlockCalendarMonth !== null ? Number(unlockCalendarMonth.slice(0, 4)) : null;
    const progressNowPct =
      spec.priceMinor > 0
        ? Math.min(
            100,
            Number(
              divideBigIntHalfUp(
                BigInt(input.currentCorpusMinor) * BPS_DENOMINATOR,
                BigInt(spec.priceMinor)
              )
            ) / 100
          )
        : 100;

    return {
      id: spec.id,
      name: spec.name,
      category: spec.category,
      tierLabel: spec.tierLabel,
      priceMinor: spec.priceMinor,
      isCustom: spec.isCustom,
      unlockedNow: unlockMonths === 0,
      unlockMonths,
      unlockCalendarYear,
      unlockCalendarMonth,
      progressNowPct,
      affordableAtHorizon: unlockMonths !== null
    };
  });

  const purchasingPowerSummary: RetirementPurchasingPowerTier[] = (
    ["tech", "vehicle", "home"] as const
  ).map((category) => ({
    category,
    bestNow: bestTierWithinMonths(milestones, category, 0),
    bestInThreeYears: bestTierWithinMonths(milestones, category, 36),
    bestInFiveYears: bestTierWithinMonths(milestones, category, 60),
    bestAtHorizon: bestTierWithinMonths(milestones, category, null)
  }));

  return RetirementSimulateResponseSchema.parse({
    input,
    summary: {
      savingsRateOfSalaryPct,
      firstYearSavingsMinor: firstPoint.annualSavingsMinor,
      totalContributedMinor: mainPath.totalNewContributedMinor,
      startingCorpusMinor: input.currentCorpusMinor,
      totalReturnsMinor: lastPoint.cumulativeReturnsMinor,
      finalCorpusNominalMinor: lastPoint.endingCorpusNominalMinor,
      finalCorpusRealMinor: lastPoint.endingCorpusRealMinor,
      monthlyPassiveIncomeNominalMinor: lastPoint.monthlyPassiveIncomeNominalMinor,
      monthlyPassiveIncomeRealMinor: lastPoint.monthlyPassiveIncomeRealMinor,
      annualPassiveIncomeNominalMinor: lastPoint.annualPassiveIncomeNominalMinor,
      annualPassiveIncomeRealMinor: lastPoint.annualPassiveIncomeRealMinor,
      targetMonthlyExpenseNominalAtHorizonMinor: lastPoint.inflationAdjustedMonthlyExpenseMinor,
      requiredCorpusForExpenseNominalMinor,
      requiredCorpusForExpenseRealMinor,
      expenseCoveragePct: lastPoint.expenseCoveragePct,
      yearsToFinancialIndependence: mainPath.yearsToFinancialIndependence,
      canRetireWithinHorizon:
        mainPath.yearsToFinancialIndependence !== null ||
        (input.targetMonthlyExpenseMinor === 0 && lastPoint.endingCorpusNominalMinor > 0),
      costOfWaitingThreeYearsCorpusDiffMinor
    },
    yearlySeries: [...mainPath.yearlySeries],
    savingsRateMatrix,
    milestones,
    purchasingPowerSummary,
    formulaVersion: RETIREMENT_FORMULA_VERSION,
    assumptions: {
      rateConvention: "nominal_annual_compounded_monthly",
      inflationAdjustment: "annual_discount_factor",
      withdrawalTiming: "beginning_of_retirement_year",
      limitations: [
        "Illustrative projection only; investment returns fluctuate and are never guaranteed.",
        "Taxes (LTCG/STCG, slab tax on interest/withdrawals) and exit loads are excluded unless reflected in your assumed net return.",
        "Passive income is modeled as a flat annual percentage of ending corpus and does not model sequence-of-returns risk during retirement."
      ]
    }
  });
}
