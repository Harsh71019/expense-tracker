import {
  parseSafeIntegerMinor,
  RetirementSimulateResponseSchema,
  type RetirementPreset,
  type RetirementRateComparison,
  type RetirementSimulateRequest,
  type RetirementSimulateResponse,
  type RetirementYearPoint
} from "@treasury-ops/shared";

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

type PathSimulationResult = Readonly<{
  yearlySeries: readonly RetirementYearPoint[];
  totalNewContributedMinor: number;
  yearsToFinancialIndependence: number | null;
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
    contributionDelayYears
  } = params;

  const returnBpsBig = BigInt(expectedReturnBps);
  const passiveYieldBpsBig = BigInt(passiveYieldBps);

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
    yearsToFinancialIndependence: yearsToFi
  };
}

export function simulateRetirement(input: RetirementSimulateRequest): RetirementSimulateResponse {
  const mainPath = simulateSavingsPath({
    initialCorpusMinor: input.currentCorpusMinor,
    startingMonthlySavingsMinor: input.monthlySavingsMinor,
    horizonYears: input.horizonYears,
    expectedReturnBps: input.expectedReturnBps,
    inflationBps: input.inflationBps,
    annualStepUpBps: input.annualStepUpBps,
    passiveYieldBps: input.passiveYieldBps,
    targetMonthlyExpenseMinor: input.targetMonthlyExpenseMinor,
    contributionDelayYears: 0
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
