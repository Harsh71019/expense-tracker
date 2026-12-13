import { describe, expect, it } from "vitest";

import { computeEmiPlanMetrics } from "../emi-schedule.js";

describe("computeEmiPlanMetrics", () => {
  const basePlan = {
    originalPrincipalMinor: 600_000, // ₹6,000.00
    totalInstallments: 6,
    interestRateBps: 1500, // 15.00% p.a.
    expectedMonthlyPrincipalMinor: null,
    expectedMonthlyInterestMinor: null,
    startDate: new Date("2026-01-05T00:00:00.000Z"),
    firstInstallmentDate: null,
    billingDay: null,
    status: "active" as const
  };

  it("computes remaining principal and next expected installment for an active plan", () => {
    const metrics = computeEmiPlanMetrics(basePlan, [
      {
        installmentNumber: 1,
        billedAt: new Date("2026-02-05T00:00:00.000Z"),
        principalMinor: 100_000,
        interestMinor: 7_500
      },
      {
        installmentNumber: 2,
        billedAt: new Date("2026-03-05T00:00:00.000Z"),
        principalMinor: 100_000,
        interestMinor: 6_250
      }
    ]);

    expect(metrics.observedInstallmentsCount).toBe(2);
    expect(metrics.remainingInstallmentsCount).toBe(4);
    expect(metrics.billedPrincipalMinor).toBe(200_000);
    expect(metrics.billedInterestMinor).toBe(13_750);
    expect(metrics.remainingPrincipalMinor).toBe(400_000);
    expect(metrics.nextExpectedInstallment).not.toBeNull();
    expect(metrics.nextExpectedInstallment?.installmentNumber).toBe(3);
    expect(metrics.nextExpectedInstallment?.expectedPrincipalMinor).toBe(100_000);
    // 400_000 * 1500 / 120_000 = 5_000
    expect(metrics.nextExpectedInstallment?.expectedInterestMinor).toBe(5_000);
    expect(metrics.nextExpectedInstallment?.expectedTotalMinor).toBe(105_000);
    expect(metrics.nextExpectedInstallment?.expectedDate?.toISOString()).toBe(
      "2026-04-05T00:00:00.000Z"
    );
  });

  it("clears exact remaining principal on the final installment", () => {
    const metrics = computeEmiPlanMetrics(
      {
        ...basePlan,
        originalPrincipalMinor: 385_047,
        totalInstallments: 3,
        interestRateBps: null
      },
      [
        {
          installmentNumber: 1,
          billedAt: new Date("2026-02-05T00:00:00.000Z"),
          principalMinor: 128_349,
          interestMinor: 0
        },
        {
          installmentNumber: 2,
          billedAt: new Date("2026-03-05T00:00:00.000Z"),
          principalMinor: 128_349,
          interestMinor: 0
        }
      ]
    );

    expect(metrics.remainingInstallmentsCount).toBe(1);
    expect(metrics.remainingPrincipalMinor).toBe(128_349);
    expect(metrics.nextExpectedInstallment?.installmentNumber).toBe(3);
    expect(metrics.nextExpectedInstallment?.expectedPrincipalMinor).toBe(128_349);
    expect(metrics.nextExpectedInstallment?.expectedInterestMinor).toBeNull();
    expect(metrics.nextExpectedInstallment?.expectedTotalMinor).toBe(128_349);
  });

  it("returns zero remaining and null nextExpectedInstallment when all installments are observed", () => {
    const metrics = computeEmiPlanMetrics(
      {
        ...basePlan,
        originalPrincipalMinor: 300_000,
        totalInstallments: 3,
        status: "completed"
      },
      [
        {
          installmentNumber: 1,
          billedAt: new Date("2026-02-05T00:00:00.000Z"),
          principalMinor: 100_000,
          interestMinor: 0
        },
        {
          installmentNumber: 2,
          billedAt: new Date("2026-03-05T00:00:00.000Z"),
          principalMinor: 100_000,
          interestMinor: 0
        },
        {
          installmentNumber: 3,
          billedAt: new Date("2026-04-05T00:00:00.000Z"),
          principalMinor: 100_000,
          interestMinor: 0
        }
      ]
    );

    expect(metrics.observedInstallmentsCount).toBe(3);
    expect(metrics.remainingInstallmentsCount).toBe(0);
    expect(metrics.remainingPrincipalMinor).toBe(0);
    expect(metrics.nextExpectedInstallment).toBeNull();
  });
});
