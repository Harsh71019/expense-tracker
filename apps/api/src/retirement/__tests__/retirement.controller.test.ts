import { describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { RetirementController } from "../retirement.controller.js";
import type { RetirementService } from "../retirement.service.js";

describe("RetirementController", () => {
  it("delegates baseline lookup with authenticated user id", async () => {
    const baseline = { salarySource: "none", netMonthlySalaryMinor: 0 };
    const getBaseline = vi.fn().mockResolvedValue(baseline);
    const setHeader = vi.fn();
    const controller = new RetirementController(
      focusedTestDouble<RetirementService>({ getBaseline })
    );

    await expect(
      controller.getBaseline({ id: "user-a" }, focusedTestDouble({ setHeader }))
    ).resolves.toEqual(baseline);
    expect(getBaseline).toHaveBeenCalledWith("user-a");
    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  });

  it("parses simulation request and delegates to service", () => {
    const simResult = { formulaVersion: 1 };
    const simulate = vi.fn().mockReturnValue(simResult);
    const setHeader = vi.fn();
    const controller = new RetirementController(focusedTestDouble<RetirementService>({ simulate }));

    const body = {
      netMonthlySalaryMinor: 120_000_00,
      monthlySavingsMinor: 36_000_00,
      currentCorpusMinor: 500_000_00,
      horizonYears: 15,
      expectedReturnBps: 1_200,
      inflationBps: 600,
      annualStepUpBps: 500,
      passiveYieldBps: 400,
      targetMonthlyExpenseMinor: 45_000_00
    };

    expect(controller.simulate({ id: "user-a" }, body, focusedTestDouble({ setHeader }))).toEqual(
      simResult
    );
    expect(simulate).toHaveBeenCalledWith(body);
    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  });

  it("rejects invalid simulation request payloads", () => {
    const controller = new RetirementController(focusedTestDouble<RetirementService>({}));
    expect(() => controller.simulate({ id: "user-a" }, { horizonYears: 0 })).toThrow();
  });
});
