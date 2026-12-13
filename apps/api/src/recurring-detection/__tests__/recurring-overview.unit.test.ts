import { AccountSchema, CategorySchema, RecurringRuleSchema } from "@treasury-ops/shared";
import { afterEach, describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { RecurringOverviewController } from "../recurring-overview.controller.js";
import { RecurringOverviewService } from "../recurring-overview.service.js";

const USER_ID = "user-1";
const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const CAT_RENT_ID = "22222222-2222-4222-8222-222222222222";
const CAT_SUBS_ID = "33333333-3333-4333-8333-333333333333";
const RULE_RENT_ID = "44444444-4444-4444-8444-444444444444";
const RULE_GYM_ID = "55555555-5555-4555-8555-555555555555";
const RULE_SALARY_ID = "66666666-6666-4666-8666-666666666666";

describe("Recurring overview", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("delegates controller getOverview to RecurringOverviewService", async () => {
    const getOverview = vi.fn().mockResolvedValue({ summary: {} });
    const controller = new RecurringOverviewController(focusedTestDouble({ getOverview }));

    await controller.getOverview({ id: USER_ID });
    expect(getOverview).toHaveBeenCalledWith(USER_ID);
  });

  it("consolidates rules, stats, upcoming 30-day occurrences, cadence mix, and category mix", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T10:00:00.000Z"));
    const now = new Date("2026-12-13T10:00:00.000Z");

    const account = AccountSchema.parse({
      id: ACCOUNT_ID,
      userId: USER_ID,
      name: "HDFC Bank",
      type: "bank",
      currency: "INR",
      openingBalanceMinor: 500_000,
      balanceMinor: 500_000,
      isArchived: false,
      createdAt: now,
      updatedAt: now
    });
    const rentCat = CategorySchema.parse({
      id: CAT_RENT_ID,
      userId: USER_ID,
      name: "Housing",
      kind: "expense",
      icon: "🏠",
      color: "#f97316",
      isArchived: false,
      createdAt: now,
      updatedAt: now
    });
    const subsCat = CategorySchema.parse({
      id: CAT_SUBS_ID,
      userId: USER_ID,
      name: "Fitness",
      kind: "expense",
      icon: "🏋️",
      color: "#38bdf8",
      isArchived: false,
      createdAt: now,
      updatedAt: now
    });

    const rentRule = RecurringRuleSchema.parse({
      id: RULE_RENT_ID,
      userId: USER_ID,
      template: {
        accountId: ACCOUNT_ID,
        categoryId: CAT_RENT_ID,
        type: "expense",
        amountMinor: 200_000,
        description: "Apartment Rent",
        tags: []
      },
      rrule: "FREQ=MONTHLY;BYMONTHDAY=15",
      startAt: new Date("2026-01-15T06:00:00.000Z"),
      nextRunAt: new Date("2026-12-15T06:00:00.000Z"), // in 2 days -> dueNext7d
      isPaused: false,
      autoPost: true,
      createdAt: now,
      updatedAt: now
    });
    const gymRule = RecurringRuleSchema.parse({
      id: RULE_GYM_ID,
      userId: USER_ID,
      template: {
        accountId: ACCOUNT_ID,
        categoryId: CAT_SUBS_ID,
        type: "expense",
        amountMinor: 25_000,
        description: "Gym Weekly",
        tags: []
      },
      rrule: "FREQ=WEEKLY;BYDAY=MO",
      startAt: new Date("2026-12-07T06:00:00.000Z"),
      nextRunAt: new Date("2026-12-14T06:00:00.000Z"), // tomorrow -> dueNext7d
      isPaused: false,
      autoPost: false,
      createdAt: now,
      updatedAt: now
    });
    const salaryRule = RecurringRuleSchema.parse({
      id: RULE_SALARY_ID,
      userId: USER_ID,
      template: {
        accountId: ACCOUNT_ID,
        type: "income",
        amountMinor: 1_000_000,
        description: "Salary",
        tags: []
      },
      rrule: "FREQ=MONTHLY;BYMONTHDAY=1",
      startAt: new Date("2026-01-01T06:00:00.000Z"),
      nextRunAt: new Date("2027-01-01T06:00:00.000Z"), // in 19 days -> upcoming 30d, not 7d
      isPaused: false,
      autoPost: true,
      createdAt: now,
      updatedAt: now
    });

    const service = new RecurringOverviewService(
      focusedTestDouble({ list: vi.fn().mockResolvedValue([rentRule, gymRule, salaryRule]) }),
      focusedTestDouble({ list: vi.fn().mockResolvedValue([account]) }),
      focusedTestDouble({ list: vi.fn().mockResolvedValue([rentCat, subsCat]) }),
      focusedTestDouble({ listPending: vi.fn().mockResolvedValue([]) }),
      focusedTestDouble({
        listForReview: vi.fn().mockResolvedValue({ items: [], nextCursor: null })
      })
    );

    const overview = await service.getOverview(USER_ID);

    expect(overview.rules).toHaveLength(3);
    expect(overview.summary.dueNext7dCount).toBe(2);
    expect(overview.summary.dueNext7dExpenseMinor).toBe(225_000);
    expect(overview.summary.dueNext7dIncomeMinor).toBe(0);
    expect(overview.summary.annualizedCostMinor).toBe(
      overview.stats.twelveMonthForecast.expenseMinor
    );
    expect(overview.summary.monthlyCommitmentMinor).toBe(
      overview.stats.twelveMonthForecast.monthlyExpenseAverageMinor
    );

    expect(overview.cadenceMix.map((c) => c.cadence)).toEqual(["monthly", "weekly"]);
    expect(overview.categoryMix.map((c) => c.name)).toEqual(["Housing", "Fitness"]);
    expect(overview.upcoming[0]?.description).toBe("Gym Weekly");
    expect(overview.upcoming.some((u) => u.description === "Salary")).toBe(true);
  });
});
