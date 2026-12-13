import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TransfersOverviewSchema } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TransferList } from "./transfer-list";

const mocks = vi.hoisted(() => {
  const noTags: string[] = [];
  const base = {
    userId: "user-1",
    accountId: "3fa85f64-5717-4562-b3fc-2c963f66be01",
    amountMinor: 5_000_00,
    currency: "INR" as const,
    occurredAt: new Date("2026-07-10T08:00:00.000Z"),
    tags: noTags,
    source: "manual" as const,
    status: "posted" as const,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  const transferLegA1 = {
    ...base,
    id: "3fa85f64-5717-4562-b3fc-2c963f66beef",
    transferGroupId: "grp-1",
    type: "expense" as const,
    description: "Monthly SIP top-up"
  };
  const transferLegA2 = {
    ...base,
    id: "3fa85f64-5717-4562-b3fc-2c963f66beff",
    transferGroupId: "grp-1",
    type: "income" as const,
    description: "Monthly SIP top-up"
  };
  const plainTxn = {
    ...base,
    id: "3fa85f64-5717-4562-b3fc-2c963f66bef0",
    type: "expense" as const,
    description: "Not a transfer"
  };
  return {
    transferLegA1,
    transferLegA2,
    plainTxn,
    items: [transferLegA1, transferLegA2, plainTxn],
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    fetching: false,
    isError: false
  };
});

vi.mock("@/features/accounts", () => ({ useAccounts: () => ({ data: [] }) }));

vi.mock("../hooks/use-transfers-overview", () => ({
  useTransfersOverview: (_range: unknown, initialOverview: unknown) => ({
    data: initialOverview ?? undefined,
    isError: false
  })
}));

vi.mock("@/features/transactions/hooks/use-txn-list", () => ({
  useTxnList: () => ({
    data: {
      pages: [{ items: mocks.items, pageInfo: { nextCursor: null, hasMore: false, limit: 100 } }]
    },
    hasNextPage: mocks.hasNextPage,
    isFetchingNextPage: mocks.fetching,
    isError: mocks.isError,
    fetchNextPage: mocks.fetchNextPage
  })
}));

vi.mock("./transfer-detail-drawer", () => ({
  TransferDetailDrawer: ({
    legs,
    onClose
  }: {
    legs: { description: string }[];
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label="detail-drawer">
      {legs[0]?.description}
      <button onClick={onClose}>close-drawer</button>
    </div>
  )
}));
vi.mock("./create-transfer-sheet", () => ({
  CreateTransferSheet: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="create-sheet">
      <button onClick={onClose}>close-sheet</button>
    </div>
  )
}));

const emptyPage = { items: [], pageInfo: { nextCursor: null, hasMore: false, limit: 100 } };

describe("TransferList", () => {
  beforeEach(() => {
    mocks.hasNextPage = false;
    mocks.fetching = false;
    mocks.fetchNextPage.mockReset();
  });

  it("auto-fetches further pages until exhausted, instead of requiring a manual click", () => {
    mocks.items = [mocks.transferLegA1, mocks.transferLegA2, mocks.plainTxn];
    mocks.hasNextPage = true;
    render(<TransferList initialPage={emptyPage} />);

    expect(mocks.fetchNextPage).toHaveBeenCalled();
    expect(screen.getByText("Loading more transfers…")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("does not fetch again while a page is already in flight", () => {
    mocks.items = [mocks.transferLegA1, mocks.transferLegA2, mocks.plainTxn];
    mocks.hasNextPage = true;
    mocks.fetching = true;
    render(<TransferList initialPage={emptyPage} />);

    expect(mocks.fetchNextPage).not.toHaveBeenCalled();
  });

  it("pairs legs into a single group row and ignores non-transfer transactions", () => {
    mocks.items = [mocks.transferLegA1, mocks.transferLegA2, mocks.plainTxn];
    render(<TransferList initialPage={emptyPage} />);

    expect(screen.getAllByText("Monthly SIP top-up")).toHaveLength(1);
    expect(screen.queryByText("Not a transfer")).not.toBeInTheDocument();
  });

  it("opens the detail drawer with both legs on row click", async () => {
    mocks.items = [mocks.transferLegA1, mocks.transferLegA2, mocks.plainTxn];
    const user = userEvent.setup();
    render(<TransferList initialPage={emptyPage} />);

    await user.click(screen.getByText("Monthly SIP top-up"));
    expect(screen.getByRole("dialog", { name: "detail-drawer" })).toBeVisible();
  });

  it("opens the create sheet from the New transfer button", async () => {
    mocks.items = [mocks.transferLegA1, mocks.transferLegA2, mocks.plainTxn];
    const user = userEvent.setup();
    render(<TransferList initialPage={emptyPage} />);

    await user.click(screen.getByRole("button", { name: /New transfer/ }));
    expect(screen.getByRole("dialog", { name: "create-sheet" })).toBeVisible();
  });

  it("shows the empty state when there are no transfer groups", () => {
    mocks.items = [mocks.plainTxn];
    render(<TransferList initialPage={emptyPage} />);
    expect(screen.getByRole("heading", { name: "No transfers yet" })).toBeVisible();
  });

  it("renders KPI strip, range switcher, and corridor breakdown when overview is provided", async () => {
    const user = userEvent.setup();
    mocks.items = [mocks.transferLegA1, mocks.transferLegA2];
    const overview = TransfersOverviewSchema.parse({
      range: "30d",
      from: new Date("2026-11-14T00:00:00.000Z"),
      to: new Date("2026-12-13T23:59:59.000Z"),
      bucket: "day",
      summary: {
        totalMovedMinor: 500_000,
        transferCount: 1,
        avgTransferMinor: 500_000,
        largestTransferMinor: 500_000,
        cardRepaymentsMinor: 0,
        cardRepaymentsCount: 0,
        investmentsMinor: 500_000,
        investmentsCount: 1,
        savingsSweepsMinor: 0,
        savingsSweepsCount: 0,
        uniqueCorridorsCount: 1,
        lifetimeTransferCount: 1
      },
      corridors: [
        {
          fromAccountId: "3fa85f64-5717-4562-b3fc-2c963f66be01",
          fromAccountName: "HDFC Bank",
          toAccountId: "3fa85f64-5717-4562-b3fc-2c963f66be02",
          toAccountName: "Zerodha Coin",
          category: "investment",
          movedMinor: 500_000,
          transferCount: 1,
          sharePct: 100
        }
      ],
      flowSeries: [
        {
          period: "2026-12-10",
          label: "10 Dec",
          cardRepaymentsMinor: 0,
          investmentsMinor: 500_000,
          savingsSweepsMinor: 0,
          totalMinor: 500_000,
          transferCount: 1
        }
      ]
    });

    render(<TransferList initialPage={emptyPage} initialOverview={overview} />);

    expect(screen.getByText("Moved (30D)")).toBeVisible();
    expect(screen.getByText("Card Repayments")).toBeVisible();
    expect(screen.getByText("Investments")).toBeVisible();
    expect(screen.getByText("Savings & Cash")).toBeVisible();
    expect(screen.getByText("Top account-to-account corridors")).toBeVisible();
    expect(screen.getByText("HDFC Bank → Zerodha Coin")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Flow Timeline" }));
    expect(screen.getByText("Card repayments, investments & savings sweeps")).toBeVisible();
  });
});
