import { describe, expect, it, vi } from "vitest";

import type { DbTx } from "../../common/db/db-txn.js";
import {
  AssetFundingAlreadyLinkedError,
  AssetFundingAssetUnavailableError,
  AssetFundingNotReversibleError,
  AssetFundingSourceNotEligibleError
} from "../../common/errors/asset-funding.error.js";
import { EntityNotFoundError } from "../../common/errors/entity-not-found.error.js";
import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { AssetFundingService } from "../asset-funding.service.js";

const TXN_ID = "11111111-1111-4111-8111-111111111111";
const ACCOUNT_ID = "22222222-2222-4222-8222-222222222222";
const ASSET_ID = "33333333-3333-4333-8333-333333333333";
const FUNDING_ID = "44444444-4444-4444-8444-444444444444";
const REVERSAL_ID = "55555555-5555-4555-8555-555555555555";
const NOW = new Date("2026-07-15T10:00:00.000Z");

function sampleTransaction(overrides: Record<string, unknown> = {}) {
  return {
    id: TXN_ID,
    userId: "user-1",
    accountId: ACCOUNT_ID,
    type: "expense",
    amountMinor: 50_000,
    currency: "INR",
    occurredAt: NOW,
    description: "SIP Nifty 50",
    tags: [],
    source: "manual",
    status: "posted",
    purpose: "ordinary",
    paymentRail: "upi",
    counterpartyHandle: "zerodha",
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides
  };
}

function sampleAsset(overrides: Record<string, unknown> = {}) {
  return {
    id: ASSET_ID,
    userId: "user-1",
    kind: "investment",
    name: "Nifty 50 Index",
    currency: "INR",
    openedAt: NOW,
    openingValueMinor: 50_000,
    currentValueMinor: 50_000,
    isClosed: false,
    valuationMode: "manual",
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides
  };
}

function sampleFunding(overrides: Record<string, unknown> = {}) {
  return {
    id: FUNDING_ID,
    userId: "user-1",
    assetId: ASSET_ID,
    transactionId: TXN_ID,
    amountMinor: 50_000,
    occurredAt: NOW,
    status: "posted",
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides
  };
}

function buildDeps() {
  return {
    fundings: {
      findActiveByTransactionId: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(sampleFunding()),
      findPageByAsset: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
      findByIdForUpdate: vi.fn().mockResolvedValue(sampleFunding()),
      createReversal: vi
        .fn()
        .mockResolvedValue(
          sampleFunding({ id: REVERSAL_ID, status: "reversal", reversalOf: FUNDING_ID })
        ),
      markReversed: vi
        .fn()
        .mockResolvedValue(sampleFunding({ status: "reversed", reversedBy: REVERSAL_ID }))
    },
    transactions: {
      findPostedByIdForUpdate: vi.fn().mockResolvedValue(sampleTransaction())
    },
    transactionService: {
      createInTx: vi.fn().mockResolvedValue(sampleTransaction())
    },
    assets: {
      findById: vi.fn().mockResolvedValue(sampleAsset()),
      findOpenByIdForUpdate: vi.fn().mockResolvedValue(sampleAsset())
    },
    assetService: {
      createInTx: vi.fn().mockResolvedValue(sampleAsset())
    },
    positions: {
      createFundingPositionInTx: vi.fn().mockResolvedValue(undefined),
      reverseFundingPositionInTx: vi.fn().mockResolvedValue(undefined)
    },
    rollups: {
      invalidate: vi.fn().mockResolvedValue(undefined)
    },
    audit: {
      record: vi.fn().mockResolvedValue(undefined)
    }
  };
}

function createService(deps = buildDeps()) {
  const service = new AssetFundingService(
    focusedTestDouble(deps.fundings),
    focusedTestDouble(deps.transactions),
    focusedTestDouble(deps.transactionService),
    focusedTestDouble(deps.assets),
    focusedTestDouble(deps.assetService),
    focusedTestDouble(deps.positions),
    focusedTestDouble(deps.rollups),
    focusedTestDouble(deps.audit)
  );
  return { service, deps };
}

describe("AssetFundingService", () => {
  it("links an eligible posted expense to an existing investment asset and invalidates rollups", async () => {
    const { service, deps } = createService();
    const tx = focusedTestDouble<DbTx>({});

    const result = await service.linkInTx(
      "user-1",
      TXN_ID,
      { target: { kind: "existing_asset", assetId: ASSET_ID } },
      tx
    );

    expect(result.funding.id).toBe(FUNDING_ID);
    expect(deps.audit.record).toHaveBeenCalledWith(
      "user-1",
      "asset_funding.create",
      FUNDING_ID,
      tx,
      { assetId: ASSET_ID, transactionId: TXN_ID }
    );
    expect(deps.rollups.invalidate).toHaveBeenCalledWith("user-1", "2026-07", tx);
  });

  it("rejects linking when the transaction is missing, ineligible, or already linked", async () => {
    const tx = focusedTestDouble<DbTx>({});

    const missing = createService();
    missing.deps.transactions.findPostedByIdForUpdate.mockResolvedValueOnce(null);
    await expect(
      missing.service.linkInTx(
        "user-1",
        TXN_ID,
        { target: { kind: "existing_asset", assetId: ASSET_ID } },
        tx
      )
    ).rejects.toBeInstanceOf(EntityNotFoundError);

    const income = createService();
    income.deps.transactions.findPostedByIdForUpdate.mockResolvedValueOnce(
      sampleTransaction({ type: "income" })
    );
    await expect(
      income.service.linkInTx(
        "user-1",
        TXN_ID,
        { target: { kind: "existing_asset", assetId: ASSET_ID } },
        tx
      )
    ).rejects.toBeInstanceOf(AssetFundingSourceNotEligibleError);

    const linked = createService();
    linked.deps.fundings.findActiveByTransactionId.mockResolvedValueOnce(sampleFunding());
    await expect(
      linked.service.linkInTx(
        "user-1",
        TXN_ID,
        { target: { kind: "existing_asset", assetId: ASSET_ID } },
        tx
      )
    ).rejects.toBeInstanceOf(AssetFundingAlreadyLinkedError);
  });

  it("rejects linking to a non-investment/non-FD existing asset", async () => {
    const { service, deps } = createService();
    deps.assets.findOpenByIdForUpdate.mockResolvedValueOnce(sampleAsset({ kind: "property" }));

    await expect(
      service.linkInTx(
        "user-1",
        TXN_ID,
        { target: { kind: "existing_asset", assetId: ASSET_ID } },
        focusedTestDouble({})
      )
    ).rejects.toBeInstanceOf(AssetFundingAssetUnavailableError);
  });

  it("reverses a posted funding, reverses its position, audits, and invalidates rollups", async () => {
    const { service, deps } = createService();
    const tx = focusedTestDouble<DbTx>({});

    const result = await service.reverseInTx("user-1", FUNDING_ID, tx);

    expect(result.original.status).toBe("reversed");
    expect(result.reversal.id).toBe(REVERSAL_ID);
    expect(deps.positions.reverseFundingPositionInTx).toHaveBeenCalledWith(
      "user-1",
      ASSET_ID,
      FUNDING_ID,
      `asset-funding-position-reversal:${FUNDING_ID}`,
      tx
    );
    expect(deps.audit.record).toHaveBeenCalledWith(
      "user-1",
      "asset_funding.reverse",
      FUNDING_ID,
      tx,
      { reversalId: REVERSAL_ID }
    );
    expect(deps.rollups.invalidate).toHaveBeenCalledWith("user-1", "2026-07", tx);
  });

  it("rejects reversing an already-reversed funding", async () => {
    const { service, deps } = createService();
    deps.fundings.findByIdForUpdate.mockResolvedValueOnce(
      sampleFunding({ status: "reversed", reversedBy: REVERSAL_ID })
    );

    await expect(
      service.reverseInTx("user-1", FUNDING_ID, focusedTestDouble({}))
    ).rejects.toBeInstanceOf(AssetFundingNotReversibleError);
  });

  it("reverses active funding automatically when its source transaction is reversed", async () => {
    const { service, deps } = createService();
    const tx = focusedTestDouble<DbTx>({});
    deps.fundings.findActiveByTransactionId.mockResolvedValueOnce(sampleFunding());

    await service.onTransactionReversedInTx(
      "user-1",
      focusedTestDouble(sampleTransaction()),
      focusedTestDouble(sampleTransaction({ id: REVERSAL_ID })),
      tx
    );

    expect(deps.fundings.createReversal).toHaveBeenCalledOnce();
    expect(deps.audit.record).toHaveBeenCalledWith(
      "user-1",
      "asset_funding.reverse",
      FUNDING_ID,
      tx,
      { reversalId: REVERSAL_ID, source: "transaction_reversal" }
    );
  });

  it("is a no-op on transaction reversal when no active funding exists", async () => {
    const { service, deps } = createService();

    await service.onTransactionReversedInTx(
      "user-1",
      focusedTestDouble(sampleTransaction()),
      focusedTestDouble(sampleTransaction({ id: REVERSAL_ID })),
      focusedTestDouble({})
    );

    expect(deps.fundings.createReversal).not.toHaveBeenCalled();
  });
});
