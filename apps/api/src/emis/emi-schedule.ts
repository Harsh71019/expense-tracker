import {
  sumMinorAmounts,
  type Account,
  type EmiPlanStatus,
  type NextExpectedEmiInstallment
} from "@treasury-ops/shared";

import { addMonthsInIST } from "../common/time/ist.js";

export type EmiPlanScheduleInput = Readonly<{
  originalPrincipalMinor: number;
  totalInstallments: number;
  interestRateBps: number | null;
  expectedMonthlyPrincipalMinor: number | null;
  expectedMonthlyInterestMinor: number | null;
  startDate: Date;
  firstInstallmentDate: Date | null;
  billingDay: number | null;
  status: EmiPlanStatus;
}>;

export type EmiInstallmentScheduleInput = Readonly<{
  installmentNumber: number;
  billedAt: Date;
  principalMinor: number;
  interestMinor: number;
}>;

export type ComputedEmiPlanMetrics = Readonly<{
  observedInstallmentsCount: number;
  remainingInstallmentsCount: number;
  billedPrincipalMinor: number;
  billedInterestMinor: number;
  remainingPrincipalMinor: number;
  nextExpectedInstallment: NextExpectedEmiInstallment | null;
}>;

const ANNUAL_BPS_TO_MONTHLY_DIVISOR = 120_000;

function pickNextInstallmentNumber(
  totalInstallments: number,
  installments: readonly EmiInstallmentScheduleInput[]
): number | null {
  const seen = new Set(installments.map((item) => item.installmentNumber));
  for (let n = 1; n <= totalInstallments; n += 1) {
    if (!seen.has(n)) return n;
  }
  return null;
}

function resolveExpectedDate(
  plan: EmiPlanScheduleInput,
  installments: readonly EmiInstallmentScheduleInput[],
  account?: Account
): Date | null {
  if (installments.length > 0) {
    const latest = installments.reduce((best, current) =>
      current.billedAt.getTime() > best.billedAt.getTime() ? current : best
    );
    return addMonthsInIST(latest.billedAt, 1);
  }
  if (plan.firstInstallmentDate !== null) {
    return plan.firstInstallmentDate;
  }
  if (account?.creditCardConfig !== undefined) {
    return account.creditCardConfig.nextStatementAt;
  }
  return addMonthsInIST(plan.startDate, 1);
}

/**
 * Pure computation of observed totals, remaining principal, and next expected
 * installment for an EMI plan. All arithmetic stays in integer paise.
 */
export function computeEmiPlanMetrics(
  plan: EmiPlanScheduleInput,
  installments: readonly EmiInstallmentScheduleInput[],
  account?: Account
): ComputedEmiPlanMetrics {
  const observedInstallmentsCount = installments.length;
  const billedPrincipalMinor = sumMinorAmounts(installments.map((item) => item.principalMinor));
  const billedInterestMinor = sumMinorAmounts(installments.map((item) => item.interestMinor));

  if (plan.status !== "active") {
    return {
      observedInstallmentsCount,
      remainingInstallmentsCount: 0,
      billedPrincipalMinor,
      billedInterestMinor,
      remainingPrincipalMinor: 0,
      nextExpectedInstallment: null
    };
  }

  const remainingPrincipalMinor = Math.max(0, plan.originalPrincipalMinor - billedPrincipalMinor);
  const remainingInstallmentsCount = Math.max(
    0,
    plan.totalInstallments - observedInstallmentsCount
  );

  if (remainingPrincipalMinor === 0 || remainingInstallmentsCount === 0) {
    return {
      observedInstallmentsCount,
      remainingInstallmentsCount: 0,
      billedPrincipalMinor,
      billedInterestMinor,
      remainingPrincipalMinor: 0,
      nextExpectedInstallment: null
    };
  }

  const nextNumber = pickNextInstallmentNumber(plan.totalInstallments, installments);
  if (nextNumber === null) {
    return {
      observedInstallmentsCount,
      remainingInstallmentsCount,
      billedPrincipalMinor,
      billedInterestMinor,
      remainingPrincipalMinor,
      nextExpectedInstallment: null
    };
  }

  let expectedPrincipalMinor: number;
  if (remainingInstallmentsCount === 1) {
    expectedPrincipalMinor = remainingPrincipalMinor;
  } else if (plan.expectedMonthlyPrincipalMinor !== null) {
    expectedPrincipalMinor = Math.min(remainingPrincipalMinor, plan.expectedMonthlyPrincipalMinor);
  } else {
    expectedPrincipalMinor = Math.max(
      1,
      Math.round(remainingPrincipalMinor / remainingInstallmentsCount)
    );
  }

  let expectedInterestMinor: number | null;
  if (plan.expectedMonthlyInterestMinor !== null) {
    expectedInterestMinor = plan.expectedMonthlyInterestMinor;
  } else if (plan.interestRateBps !== null) {
    expectedInterestMinor = Math.round(
      (remainingPrincipalMinor * plan.interestRateBps) / ANNUAL_BPS_TO_MONTHLY_DIVISOR
    );
  } else {
    expectedInterestMinor = null;
  }

  const expectedTotalMinor = expectedPrincipalMinor + (expectedInterestMinor ?? 0);

  return {
    observedInstallmentsCount,
    remainingInstallmentsCount,
    billedPrincipalMinor,
    billedInterestMinor,
    remainingPrincipalMinor,
    nextExpectedInstallment: {
      installmentNumber: nextNumber,
      expectedDate: resolveExpectedDate(plan, installments, account),
      expectedPrincipalMinor,
      expectedInterestMinor,
      expectedTotalMinor
    }
  };
}
