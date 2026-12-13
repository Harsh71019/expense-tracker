import { AccountSchema, CreditCardBillSchema } from "@treasury-ops/shared";
import { afterEach, describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { BillsController } from "../bills.controller.js";
import { BillsService } from "../bills.service.js";

const USER_ID = "user-1";
const CARD_A_ID = "11111111-1111-4111-8111-111111111111";
const CARD_B_ID = "22222222-2222-4222-8222-222222222222";
const BANK_ID = "33333333-3333-4333-8333-333333333333";
const BILL_1_ID = "44444444-4444-4444-8444-444444444444";
const BILL_2_ID = "55555555-5555-4555-8555-555555555555";
const BILL_3_ID = "66666666-6666-4666-8666-666666666666";

describe("Bills overview", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("delegates controller overview to BillsService.getOverview", async () => {
    const mockOverview = {
      summary: {
        totalDueMinor: 0,
        totalBilledMinor: 0,
        paidThisMonthMinor: 0,
        paidThisMonthCount: 0,
        upcomingStatementBalanceMinor: 0,
        totalCardDebtMinor: 0,
        activeCardCount: 0,
        totalBillsCount: 0,
        unpaidBillsCount: 0,
        reconciledCount: 0,
        unreconciledCount: 0,
        reconciliationRatePct: 0,
        overdueCount: 0,
        overdueMinor: 0,
        nextDueDate: null,
        nextDueAccountName: null
      },
      cards: [],
      monthlyTrend: []
    };
    const getOverview = vi.fn().mockResolvedValue(mockOverview);
    const controller = new BillsController(
      focusedTestDouble({ getOverview }),
      focusedTestDouble({})
    );

    const result = await controller.overview({ id: USER_ID });
    expect(getOverview).toHaveBeenCalledWith(USER_ID);
    expect(result).toEqual(mockOverview);
  });

  it("aggregates card utilization, overdue bills, reconciliation rate, and 6-month trend", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T10:00:00.000Z"));

    const now = new Date("2026-12-13T10:00:00.000Z");
    const cardA = AccountSchema.parse({
      id: CARD_A_ID,
      userId: USER_ID,
      name: "HDFC Regalia",
      type: "credit_card",
      currency: "INR",
      openingBalanceMinor: 0,
      balanceMinor: -450_000,
      creditCardConfig: {
        statementDay: 20,
        dueDay: 10,
        nextStatementAt: new Date("2026-12-20T00:00:00.000Z")
      },
      isArchived: false,
      createdAt: now,
      updatedAt: now
    });
    const cardB = AccountSchema.parse({
      id: CARD_B_ID,
      userId: USER_ID,
      name: "Axis Ace",
      type: "credit_card",
      currency: "INR",
      openingBalanceMinor: 0,
      balanceMinor: -120_000,
      isArchived: false,
      createdAt: now,
      updatedAt: now
    });
    const bank = AccountSchema.parse({
      id: BANK_ID,
      userId: USER_ID,
      name: "HDFC Savings",
      type: "bank",
      currency: "INR",
      openingBalanceMinor: 1_000_000,
      balanceMinor: 1_000_000,
      isArchived: false,
      createdAt: now,
      updatedAt: now
    });

    const bill1 = CreditCardBillSchema.parse({
      id: BILL_1_ID,
      userId: USER_ID,
      accountId: CARD_A_ID,
      cycleStart: new Date("2026-10-21T00:00:00.000Z"),
      cycleEnd: new Date("2026-11-20T00:00:00.000Z"),
      dueDate: new Date("2026-12-10T00:00:00.000Z"), // overdue as of Dec 13
      amountDueMinor: 300_000,
      reconciliationStatus: "reconciled",
      paidMinor: 100_000,
      remainingMinor: 200_000,
      paymentStatus: "partial",
      createdAt: now,
      updatedAt: now
    });
    const bill2 = CreditCardBillSchema.parse({
      id: BILL_2_ID,
      userId: USER_ID,
      accountId: CARD_B_ID,
      cycleStart: new Date("2026-11-01T00:00:00.000Z"),
      cycleEnd: new Date("2026-11-30T00:00:00.000Z"),
      dueDate: new Date("2026-12-20T00:00:00.000Z"), // upcoming
      amountDueMinor: 80_000,
      reconciliationStatus: "awaiting_statement",
      paidMinor: 0,
      remainingMinor: 80_000,
      paymentStatus: "unpaid",
      createdAt: now,
      updatedAt: now
    });
    const bill3 = CreditCardBillSchema.parse({
      id: BILL_3_ID,
      userId: USER_ID,
      accountId: CARD_A_ID,
      cycleStart: new Date("2026-09-21T00:00:00.000Z"),
      cycleEnd: new Date("2026-10-20T00:00:00.000Z"),
      dueDate: new Date("2026-11-10T00:00:00.000Z"), // Nov paid
      amountDueMinor: 150_000,
      reconciliationStatus: "reconciled",
      paidMinor: 150_000,
      remainingMinor: 0,
      paymentStatus: "paid",
      createdAt: now,
      updatedAt: now
    });

    const service = new BillsService(
      focusedTestDouble({ listAll: vi.fn().mockResolvedValue([cardA, cardB, bank]) }),
      focusedTestDouble({
        listAll: vi.fn().mockResolvedValue([bill2, bill1, bill3]),
        paidInPeriod: vi.fn().mockResolvedValue({ totalMinor: 100_000, count: 1 })
      }),
      focusedTestDouble({}),
      focusedTestDouble({}),
      focusedTestDouble({}),
      focusedTestDouble({}),
      focusedTestDouble({})
    );

    const overview = await service.getOverview(USER_ID);

    expect(overview.summary.totalDueMinor).toBe(280_000);
    expect(overview.summary.totalBilledMinor).toBe(530_000);
    expect(overview.summary.paidThisMonthMinor).toBe(100_000);
    expect(overview.summary.paidThisMonthCount).toBe(1);
    expect(overview.summary.totalCardDebtMinor).toBe(570_000);
    expect(overview.summary.upcomingStatementBalanceMinor).toBe(290_000);
    expect(overview.summary.activeCardCount).toBe(2);
    expect(overview.summary.reconciledCount).toBe(2);
    expect(overview.summary.unreconciledCount).toBe(1);
    expect(overview.summary.reconciliationRatePct).toBe(67);
    expect(overview.summary.overdueCount).toBe(1);
    expect(overview.summary.overdueMinor).toBe(200_000);
    expect(overview.summary.nextDueAccountName).toBe("HDFC Regalia");

    expect(overview.cards).toHaveLength(2);
    expect(overview.cards[0]?.accountName).toBe("HDFC Regalia");
    expect(overview.cards[0]?.unpaidBillsMinor).toBe(200_000);
    expect(overview.cards[0]?.unbilledMinor).toBe(250_000);
    expect(overview.cards[1]?.accountName).toBe("Axis Ace");
    expect(overview.cards[1]?.unpaidBillsMinor).toBe(80_000);
    expect(overview.cards[1]?.unbilledMinor).toBe(40_000);

    expect(overview.monthlyTrend).toHaveLength(6);
    const dec = overview.monthlyTrend.find((point) => point.month === "2026-12");
    expect(dec).toMatchObject({
      billedMinor: 380_000,
      paidMinor: 100_000,
      remainingMinor: 280_000,
      billsCount: 2,
      reconciledCount: 1,
      reconciliationRatePct: 50
    });
    const nov = overview.monthlyTrend.find((point) => point.month === "2026-11");
    expect(nov).toMatchObject({
      billedMinor: 150_000,
      paidMinor: 150_000,
      remainingMinor: 0,
      billsCount: 1,
      reconciledCount: 1,
      reconciliationRatePct: 100
    });
  });
});
