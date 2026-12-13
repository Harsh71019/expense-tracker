import { AccountSchema, TransactionSchema } from "@treasury-ops/shared";
import { describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { TransferController } from "../transfer.controller.js";
import { TransferService } from "../transfer.service.js";

const USER_ID = "user-1";
const BANK_ID = "11111111-1111-4111-8111-111111111111";
const CARD_ID = "22222222-2222-4222-8222-222222222222";
const INVEST_ID = "33333333-3333-4333-8333-333333333333";
const SAVINGS_ID = "44444444-4444-4444-8444-444444444444";
const GRP_1 = "55555555-5555-4555-8555-555555555555";
const GRP_2 = "66666666-6666-4666-8666-666666666666";
const GRP_3 = "77777777-7777-4777-8777-777777777777";
const BILL_ID = "88888888-8888-4888-8888-888888888888";

describe("Transfers overview", () => {
  it("delegates controller overview with parsed range query", async () => {
    const getOverview = vi.fn().mockResolvedValue({ range: "90d" });
    const controller = new TransferController(focusedTestDouble({ getOverview }));

    await controller.overview({ id: USER_ID }, { range: "90d" });
    expect(getOverview).toHaveBeenCalledWith(USER_ID, "90d");

    await controller.overview({ id: USER_ID }, {});
    expect(getOverview).toHaveBeenLastCalledWith(USER_ID, "30d");
  });

  it("classifies card repayments, investment sweeps, and savings corridors", async () => {
    const now = new Date("2026-12-13T10:00:00.000Z");
    const makeAccount = (id: string, name: string, type: "bank" | "credit_card" | "investment") =>
      AccountSchema.parse({
        id,
        userId: USER_ID,
        name,
        type,
        currency: "INR",
        openingBalanceMinor: 0,
        balanceMinor: 0,
        isArchived: false,
        createdAt: now,
        updatedAt: now
      });

    const bank = makeAccount(BANK_ID, "HDFC Bank", "bank");
    const card = makeAccount(CARD_ID, "HDFC Regalia", "credit_card");
    const invest = makeAccount(INVEST_ID, "Zerodha Coin", "investment");
    const savings = makeAccount(SAVINGS_ID, "IDFC Savings", "bank");

    const makeLeg = (
      id: string,
      accountId: string,
      type: "expense" | "income",
      amountMinor: number,
      transferGroupId: string,
      billId?: string
    ) =>
      TransactionSchema.parse({
        id,
        userId: USER_ID,
        accountId,
        type,
        amountMinor,
        occurredAt: new Date("2026-12-10T06:00:00.000Z"),
        description: "Transfer",
        tags: [],
        currency: "INR",
        source: "manual",
        status: "posted",
        paymentRail: "unknown",
        counterpartyHandle: null,
        transferGroupId,
        ...(billId === undefined ? {} : { billId }),
        createdAt: now,
        updatedAt: now
      });

    const legs = [
      makeLeg("a0000001-0000-4000-8000-000000000001", BANK_ID, "expense", 150_000, GRP_1),
      makeLeg("a0000001-0000-4000-8000-000000000002", CARD_ID, "income", 150_000, GRP_1, BILL_ID),
      makeLeg("a0000001-0000-4000-8000-000000000003", BANK_ID, "expense", 300_000, GRP_2),
      makeLeg("a0000001-0000-4000-8000-000000000004", INVEST_ID, "income", 300_000, GRP_2),
      makeLeg("a0000001-0000-4000-8000-000000000005", BANK_ID, "expense", 50_000, GRP_3),
      makeLeg("a0000001-0000-4000-8000-000000000006", SAVINGS_ID, "income", 50_000, GRP_3)
    ];

    const service = new TransferService(
      focusedTestDouble({}),
      focusedTestDouble({ listAll: vi.fn().mockResolvedValue([bank, card, invest, savings]) }),
      focusedTestDouble({
        findPostedTransferLegsInRange: vi.fn().mockResolvedValue(legs),
        countLifetimeTransfers: vi.fn().mockResolvedValue(12)
      }),
      focusedTestDouble({}),
      focusedTestDouble({ log: vi.fn(), warn: vi.fn() })
    );

    const overview = await service.getOverview(USER_ID, "30d", now);

    expect(overview.summary.totalMovedMinor).toBe(500_000);
    expect(overview.summary.transferCount).toBe(3);
    expect(overview.summary.largestTransferMinor).toBe(300_000);
    expect(overview.summary.cardRepaymentsMinor).toBe(150_000);
    expect(overview.summary.investmentsMinor).toBe(300_000);
    expect(overview.summary.savingsSweepsMinor).toBe(50_000);
    expect(overview.summary.uniqueCorridorsCount).toBe(3);
    expect(overview.summary.lifetimeTransferCount).toBe(12);

    expect(overview.corridors[0]).toMatchObject({
      fromAccountName: "HDFC Bank",
      toAccountName: "Zerodha Coin",
      category: "investment",
      movedMinor: 300_000,
      sharePct: 60
    });
    expect(overview.flowSeries).toHaveLength(30);
    const dec10 = overview.flowSeries.find((point) => point.period === "2026-12-10");
    expect(dec10).toMatchObject({
      cardRepaymentsMinor: 150_000,
      investmentsMinor: 300_000,
      savingsSweepsMinor: 50_000,
      totalMinor: 500_000,
      transferCount: 3
    });
  });
});
