import { Injectable } from "@nestjs/common";
import {
  MAX_RETIREMENT_STEP_UP_BPS,
  RetirementBaselineSchema,
  type AssetKind,
  type RetirementBaseline,
  type RetirementSalarySource,
  type RetirementSimulateRequest,
  type RetirementSimulateResponse
} from "@treasury-ops/shared";

import { MoneyOutOfRangeError } from "../common/errors/money-out-of-range.error.js";
import { getPrecedingISTMonths, toISTMonth } from "../common/time/ist.js";
import { FinancialProfileRepository } from "../financial-profiles/financial-profile.repository.js";
import { EssentialBurnService } from "../financial-safety/essential-burn.service.js";
import { NetWorthService } from "../net-worth/net-worth.service.js";
import { MonthlyRollupService } from "../reports/monthly-rollup.service.js";
import { RETIREMENT_PRESETS, simulateRetirement } from "./retirement-math.js";

const INVESTABLE_ASSET_KINDS = new Set<AssetKind>([
  "investment",
  "fixed_deposit",
  "gold",
  "silver"
]);
const DEFAULT_HORIZON_YEARS = 20;
const DEFAULT_EXPECTED_RETURN_BPS = 1_200;
const DEFAULT_INFLATION_BPS = 600;
const DEFAULT_STEP_UP_BPS = 500;
const DEFAULT_PASSIVE_YIELD_BPS = 400;
const DEFAULT_SAVINGS_PCT = 30;
const FALLBACK_MONTHLY_SAVINGS_MINOR = 2_000_000; // ₹20,000/mo when no salary/spend data exists yet

@Injectable()
export class RetirementService {
  constructor(
    private readonly financialProfiles: FinancialProfileRepository,
    private readonly netWorth: NetWorthService,
    private readonly essentialBurn: EssentialBurnService,
    private readonly rollups: MonthlyRollupService
  ) {}

  async getBaseline(userId: string, now: Date = new Date()): Promise<RetirementBaseline> {
    const currentMonth = toISTMonth(now);
    const recentCompleteMonths = getPrecedingISTMonths(now, 3);

    const [profile, effectiveSalary, netWorthSnapshot, essentialBurnSnapshot, recentRollups] =
      await Promise.all([
        this.financialProfiles.findProfile(userId),
        this.financialProfiles.findEffectiveSalaryVersion(userId, now),
        this.netWorth.get(userId),
        this.essentialBurn.getEssentialBurn(userId, now),
        Promise.all(recentCompleteMonths.map((month) => this.rollups.getOrCompute(userId, month)))
      ]);

    const currentRollup = await this.rollups.getOrCompute(userId, currentMonth);

    const validCompleteRollups = recentRollups.filter(
      (rollup): rollup is NonNullable<typeof rollup> =>
        rollup !== null && (rollup.totalIncomeMinor > 0 || rollup.totalConsumptionMinor > 0)
    );

    const avgCompleteIncomeMinor =
      validCompleteRollups.length > 0
        ? Math.round(
            validCompleteRollups.reduce((sum, r) => sum + r.totalIncomeMinor, 0) /
              validCompleteRollups.length
          )
        : (currentRollup?.totalIncomeMinor ?? 0);

    const averageMonthlySpendMinor =
      validCompleteRollups.length > 0
        ? Math.round(
            validCompleteRollups.reduce((sum, r) => sum + r.totalConsumptionMinor, 0) /
              validCompleteRollups.length
          )
        : (currentRollup?.totalConsumptionMinor ?? 0);

    let salarySource: RetirementSalarySource = "none";
    let netMonthlySalaryMinor = 0;
    if (effectiveSalary !== null) {
      salarySource = "configured";
      netMonthlySalaryMinor = effectiveSalary.netMonthlySalaryMinor;
    } else if (avgCompleteIncomeMinor > 0) {
      salarySource = "actual_income";
      netMonthlySalaryMinor = avgCompleteIncomeMinor;
    }

    const investedAssetsMinor = netWorthSnapshot.assets
      .filter((asset) => INVESTABLE_ASSET_KINDS.has(asset.kind) && asset.valueMinor > 0)
      .reduce((sum, asset) => sum + asset.valueMinor, 0);

    const essentialMonthlyBurnMinor = essentialBurnSnapshot.averageMonthlyEssentialMinor ?? 0;
    const observedMonthlySavingsMinor =
      netMonthlySalaryMinor > 0 ? netMonthlySalaryMinor - averageMonthlySpendMinor : 0;
    const observedSavingsRatePct =
      netMonthlySalaryMinor > 0
        ? Math.round((observedMonthlySavingsMinor / netMonthlySalaryMinor) * 10_000) / 100
        : null;

    const annualIncrementBps =
      profile?.expectedAnnualIncrementBps !== null &&
      profile?.expectedAnnualIncrementBps !== undefined
        ? Math.min(MAX_RETIREMENT_STEP_UP_BPS, profile.expectedAnnualIncrementBps)
        : null;

    const suggestedMonthlySavingsMinor =
      observedMonthlySavingsMinor > 0
        ? observedMonthlySavingsMinor
        : netMonthlySalaryMinor > 0
          ? Math.round((netMonthlySalaryMinor * DEFAULT_SAVINGS_PCT) / 100)
          : FALLBACK_MONTHLY_SAVINGS_MINOR;

    const suggestedTargetExpenseMinor =
      essentialMonthlyBurnMinor > 0
        ? essentialMonthlyBurnMinor
        : averageMonthlySpendMinor > 0
          ? averageMonthlySpendMinor
          : netMonthlySalaryMinor > 0
            ? Math.round((netMonthlySalaryMinor * 50) / 100)
            : 4_000_000; // ₹40,000/mo fallback if user has zero history

    return RetirementBaselineSchema.parse({
      salarySource,
      netMonthlySalaryMinor,
      annualIncrementBps,
      currentInvestedCorpusMinor: investedAssetsMinor,
      currentNetWorthMinor: netWorthSnapshot.netWorthMinor,
      essentialMonthlyBurnMinor,
      averageMonthlySpendMinor,
      observedMonthlySavingsMinor,
      observedSavingsRatePct,
      suggestedSimulation: {
        netMonthlySalaryMinor,
        monthlySavingsMinor: suggestedMonthlySavingsMinor,
        currentCorpusMinor: investedAssetsMinor,
        horizonYears: DEFAULT_HORIZON_YEARS,
        expectedReturnBps: DEFAULT_EXPECTED_RETURN_BPS,
        inflationBps: DEFAULT_INFLATION_BPS,
        annualStepUpBps: annualIncrementBps ?? DEFAULT_STEP_UP_BPS,
        passiveYieldBps: DEFAULT_PASSIVE_YIELD_BPS,
        targetMonthlyExpenseMinor: suggestedTargetExpenseMinor
      },
      presets: [...RETIREMENT_PRESETS],
      asOf: now
    });
  }

  simulate(input: RetirementSimulateRequest): RetirementSimulateResponse {
    try {
      return simulateRetirement(input);
    } catch (error: unknown) {
      if (error instanceof RangeError) {
        throw new MoneyOutOfRangeError();
      }
      throw error;
    }
  }
}
