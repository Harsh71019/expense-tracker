import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccountSchema, BillPageSchema, BillsOverviewSchema } from "@treasury-ops/shared";
import { describe, expect, it, vi } from "vitest";

import { BillList } from "./bill-list";

const mocks = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("../hooks/use-bills", () => ({
  useBills: (_filters: unknown, initialPage: unknown) => ({
    data: { pages: [initialPage] },
    isError: false,
    hasNextPage: false,
    isFetchingNextPage: false
  }),
  useBillsOverview: (_initialOverview: unknown) => ({
    data: _initialOverview ?? undefined,
    isError: false
  })
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push })
}));

const timestamp = new Date("2026-07-25T00:00:00.000Z");
const card = AccountSchema.parse({
  id: "3fa85f64-5717-4562-b3fc-2c963f66be02",
  userId: "user-1",
  name: "HDFC Card",
  type: "credit_card",
  currency: "INR",
  openingBalanceMinor: 0,
  balanceMinor: -10_000,
  isArchived: false,
  createdAt: timestamp,
  updatedAt: timestamp
});
const page = BillPageSchema.parse({
  items: [
    {
      id: "3fa85f64-5717-4562-b3fc-2c963f66be01",
      userId: "user-1",
      accountId: card.id,
      cycleStart: new Date("2026-06-26T00:00:00.000Z"),
      cycleEnd: timestamp,
      dueDate: new Date("2026-08-15T00:00:00.000Z"),
      amountDueMinor: 10_000,
      reconciliationStatus: "awaiting_statement",
      paidMinor: 2_500,
      remainingMinor: 7_500,
      paymentStatus: "partial",
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ],
  pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
});

describe("BillList", () => {
  it("shows authoritative bill amounts and statement action", () => {
    render(<BillList initialPage={page} filters={{ limit: 50 }} accounts={[card]} />);
    expect(screen.getByRole("heading", { name: "Credit card bills" })).toBeVisible();
    expect(screen.getByText("HDFC Card")).toBeVisible();
    expect(screen.getByText("Statement required")).toBeVisible();
    expect(screen.getByRole("progressbar", { name: "25% of bill paid" })).toHaveAttribute(
      "aria-valuenow",
      "25"
    );
    expect(screen.getByRole("link", { name: /Open bill/ })).toHaveAttribute(
      "href",
      `/bills/${page.items[0]?.id}`
    );
  });

  it("distinguishes missing cards from a configured card awaiting its first bill", () => {
    const empty = BillPageSchema.parse({
      items: [],
      pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
    });
    const { rerender } = render(
      <BillList initialPage={empty} filters={{ limit: 50 }} accounts={[]} />
    );
    expect(screen.getByText("No credit cards configured")).toBeVisible();

    rerender(<BillList initialPage={empty} filters={{ limit: 50 }} accounts={[card]} />);
    expect(screen.getByText("No generated bills yet")).toBeVisible();
  });

  it("serializes filters into the route", async () => {
    const user = userEvent.setup();
    render(<BillList initialPage={page} filters={{ limit: 50 }} accounts={[card]} />);
    await user.click(screen.getByRole("combobox", { name: "Filter by payment status" }));
    await user.click(screen.getByRole("option", { name: "Part-paid" }));
    expect(mocks.push).toHaveBeenCalledWith("/bills?paymentStatus=partial");
  });

  it("renders KPI strip, utilization hero, and status tabs when overview is provided", async () => {
    const user = userEvent.setup();
    const overview = BillsOverviewSchema.parse({
      summary: {
        totalDueMinor: 7_500,
        totalBilledMinor: 10_000,
        paidThisMonthMinor: 2_500,
        paidThisMonthCount: 1,
        upcomingStatementBalanceMinor: 2_500,
        totalCardDebtMinor: 10_000,
        activeCardCount: 1,
        totalBillsCount: 1,
        unpaidBillsCount: 1,
        reconciledCount: 0,
        unreconciledCount: 1,
        reconciliationRatePct: 0,
        overdueCount: 0,
        overdueMinor: 0,
        nextDueDate: new Date("2026-08-15T00:00:00.000Z"),
        nextDueAccountName: "HDFC Card"
      },
      cards: [
        {
          accountId: card.id,
          accountName: "HDFC Card",
          cardBalanceMinor: -10_000,
          debtMinor: 10_000,
          unpaidBillsMinor: 7_500,
          unbilledMinor: 2_500,
          shareOfDuePct: 100,
          shareOfDebtPct: 100,
          billsCount: 1,
          unpaidBillsCount: 1,
          unreconciledCount: 1,
          statementDay: 25,
          dueDay: 15,
          nextStatementAt: null,
          latestBill: page.items[0] ?? null
        }
      ],
      monthlyTrend: [
        {
          month: "2026-08",
          label: "Aug",
          billedMinor: 10_000,
          paidMinor: 2_500,
          remainingMinor: 7_500,
          billsCount: 1,
          reconciledCount: 0,
          reconciliationRatePct: 0
        }
      ]
    });

    render(
      <BillList
        initialPage={page}
        initialOverview={overview}
        filters={{ limit: 50 }}
        accounts={[card]}
      />
    );

    expect(screen.getByText("Total Due")).toBeVisible();
    expect(screen.getByText("Paid This Month")).toBeVisible();
    expect(screen.getByText("Upcoming Statement")).toBeVisible();
    expect(screen.getByText("Reconciliation Rate")).toBeVisible();
    expect(screen.getByText("Credit Card Exposure")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Paid" }));
    expect(mocks.push).toHaveBeenCalledWith("/bills?paymentStatus=paid");
  });
});
