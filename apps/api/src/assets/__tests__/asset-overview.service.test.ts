import { describe, expect, it, vi } from "vitest";
import type { Account, Asset, Valuation } from "@treasury-ops/shared";

import { AssetController } from "../asset.controller.js";
import { AssetOverviewService } from "../asset-overview.service.js";

const now = new Date();
const sixtyDaysAgo = new Date(now.getTime() - 60 * 86_400_000);
const fiveDaysAgo = new Date(now.getTime() - 5 * 86_400_000);

const sampleAccount: Account = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "user-1",
  name: "HDFC Savings",
  type: "bank",
  currency: "INR",
  openingBalanceMinor: 100_000_00,
  balanceMinor: 150_000_00,
  isArchived: false,
  createdAt: sixtyDaysAgo,
  updatedAt: now
};

const fdAsset: Asset = {
  id: "22222222-2222-4222-8222-222222222222",
  userId: "user-1",
  kind: "fixed_deposit",
  name: "SBI FD",
  openedAt: sixtyDaysAgo,
  annualRateBps: 725,
  isClosed: false,
  createdAt: sixtyDaysAgo,
  updatedAt: fiveDaysAgo
};

const mfAsset: Asset = {
  id: "33333333-3333-4333-8333-333333333333",
  userId: "user-1",
  kind: "investment",
  name: "Parag Parikh Flexi Cap",
  openedAt: sixtyDaysAgo,
  isClosed: false,
  createdAt: sixtyDaysAgo,
  updatedAt: sixtyDaysAgo
};

const loanAsset: Asset = {
  id: "44444444-4444-4444-8444-444444444444",
  userId: "user-1",
  kind: "loan_liability",
  name: "Education Loan",
  openedAt: sixtyDaysAgo,
  isClosed: false,
  createdAt: sixtyDaysAgo,
  updatedAt: fiveDaysAgo
};

const sampleValuations: Valuation[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    userId: "user-1",
    assetId: fdAsset.id,
    valueMinor: 220_000_00,
    valuedAt: fiveDaysAgo,
    source: "manual",
    createdAt: fiveDaysAgo
  },
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    userId: "user-1",
    assetId: fdAsset.id,
    valueMinor: 200_000_00,
    valuedAt: sixtyDaysAgo,
    source: "manual",
    createdAt: sixtyDaysAgo
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
    userId: "user-1",
    assetId: mfAsset.id,
    valueMinor: 115_000_00,
    valuedAt: sixtyDaysAgo,
    source: "manual",
    createdAt: sixtyDaysAgo
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
    userId: "user-1",
    assetId: loanAsset.id,
    valueMinor: -50_000_00,
    valuedAt: fiveDaysAgo,
    source: "manual",
    createdAt: fiveDaysAgo
  }
];

describe("AssetOverviewService", () => {
  it("computes net worth, invested cost, unrealized gain, stale warnings, and history curve", async () => {
    const mockAccounts = { list: vi.fn().mockResolvedValue([sampleAccount]) };
    const mockAssets = { list: vi.fn().mockResolvedValue([fdAsset, mfAsset, loanAsset]) };
    const mockValuations = { listForAssets: vi.fn().mockResolvedValue(sampleValuations) };
    const mockFundings = {
      listActiveForAssets: vi.fn().mockResolvedValue([
        {
          assetId: mfAsset.id,
          amountMinor: 10_000_00,
          occurredAt: fiveDaysAgo
        }
      ])
    };
    const mockReceivables = {
      listActive: vi.fn().mockResolvedValue([
        {
          receivableId: "55555555-5555-4555-8555-555555555555",
          counterpartyName: "Amit",
          outstandingMinor: 25_000_00,
          asOf: fiveDaysAgo
        }
      ])
    };

    const service = new AssetOverviewService(
      // @ts-expect-error mock repository for unit test
      mockAccounts,
      mockAssets,
      mockValuations,
      mockFundings,
      mockReceivables
    );

    const overview = await service.getOverview("user-1", "90d");

    expect(overview.range).toBe("90d");
    // FD current = 220k, MF current = 115k + 10k post-valuation funding = 125k -> gross = 345k
    expect(overview.summary.grossAssetsMinor).toBe(345_000_00);
    expect(overview.summary.liabilitiesMinor).toBe(-50_000_00);
    expect(overview.summary.netAssetsMinor).toBe(295_000_00);
    expect(overview.summary.accountsMinor).toBe(150_000_00);
    expect(overview.summary.receivablesMinor).toBe(25_000_00);
    expect(overview.summary.netWorthMinor).toBe(470_000_00);
    // Invested cost = FD 200k + MF (115k initial + 10k funding) = 325k; unrealized gain = 20k
    expect(overview.summary.investedCostMinor).toBe(325_000_00);
    expect(overview.summary.unrealizedGainMinor).toBe(20_000_00);
    expect(overview.summary.staleCount).toBe(1);
    expect(overview.assets.find((item) => item.asset.id === mfAsset.id)?.isStale).toBe(true);
    expect(overview.assets.find((item) => item.asset.id === fdAsset.id)?.isStale).toBe(false);
    expect(overview.byKind.length).toBe(3);
    expect(overview.history.length).toBeGreaterThan(10);
    expect(overview.history.at(-1)?.netWorthMinor).toBe(470_000_00);
  });

  it("delegates GET /v1/assets/overview with default and explicit range", async () => {
    const overviewPayload = { range: "30d" };
    const mockOverview = { getOverview: vi.fn().mockResolvedValue(overviewPayload) };
    const controller = new AssetController(
      // @ts-expect-error mock AssetService
      {},
      {},
      undefined,
      mockOverview
    );

    const res = await controller.getOverview({ id: "user-1" }, { range: "30d" });
    expect(res).toEqual(overviewPayload);
    expect(mockOverview.getOverview).toHaveBeenCalledWith("user-1", "30d");

    await controller.getOverview({ id: "user-1" }, {});
    expect(mockOverview.getOverview).toHaveBeenCalledWith("user-1", "90d");
  });
});
