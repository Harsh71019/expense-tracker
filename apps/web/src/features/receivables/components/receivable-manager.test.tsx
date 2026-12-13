import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ReceivablePageSchema,
  ReceivableSchema,
  ReceivableSummarySchema,
  ReceivablesOverviewSchema
} from "@treasury-ops/shared";
import { describe, expect, it, vi } from "vitest";

import { ReceivableDetail } from "./receivable-detail";
import { ReceivableManager } from "./receivable-manager";

const mocks = vi.hoisted(() => {
  const state: { searchStatus: string | null } = { searchStatus: null };
  return {
    push: vi.fn(),
    state
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => ({
    get: (key: string) => (key === "status" ? mocks.state.searchStatus : null),
    toString: () => (mocks.state.searchStatus === null ? "" : `status=${mocks.state.searchStatus}`)
  })
}));
vi.mock("../hooks/use-receivables", () => ({
  useReceivables: (_query: unknown, initialData: unknown) => ({
    data: initialData
  })
}));
vi.mock("../hooks/use-receivable-summary", () => ({
  useReceivableSummary: (initialData: unknown) => ({ data: initialData }),
  useReceivablesOverview: (initialOverview: unknown) => ({ data: initialOverview ?? undefined })
}));
vi.mock("../hooks/use-receivable", () => ({
  useReceivable: (_id: string, initialData: unknown) => ({ data: initialData })
}));
vi.mock("./receivable-event-list", () => ({
  ReceivableEventList: () => <div>Event list</div>
}));
vi.mock("./record-repayment-sheet", () => ({
  RecordRepaymentSheet: ({ receivable }: { receivable: { counterpartyName: string } }) => (
    <div role="dialog">Repay {receivable.counterpartyName}</div>
  )
}));
vi.mock("./create-receivable-sheet", () => ({
  CreateReceivableSheet: () => <div role="dialog">Add debt dialog</div>
}));

const now = new Date("2026-12-13T00:00:00.000Z");
const rec = ReceivableSchema.parse({
  id: "11111111-1111-4111-8111-111111111111",
  counterpartyName: "Rohan",
  openedAt: new Date("2026-11-20T00:00:00.000Z"),
  dueAt: new Date("2026-12-20T00:00:00.000Z"),
  outstandingMinor: 300_000,
  confirmedRepaidMinor: 100_000,
  repaymentCount: 1,
  status: "active",
  isMigrated: false,
  createdAt: now,
  updatedAt: now
});

describe("ReceivableManager & ReceivableDetail", () => {
  it("renders recovery hero, 4 KPI cards, aging panel, and quick repayment drawer", async () => {
    const user = userEvent.setup();
    const page = ReceivablePageSchema.parse({
      items: [rec],
      pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
    });
    const summary = ReceivableSummarySchema.parse({
      totalOutstandingMinor: 300_000,
      totalConfirmedRepaidMinor: 100_000,
      activeCount: 1,
      dueCount: 0
    });
    const overview = ReceivablesOverviewSchema.parse({
      summary: {
        totalOutstandingMinor: 300_000,
        totalConfirmedRepaidMinor: 100_000,
        totalOriginalPrincipalMinor: 400_000,
        recoveryRatePct: 25,
        activeCount: 1,
        settledCount: 0,
        cancelledCount: 0,
        overdueCount: 0,
        overdueMinor: 0,
        repaidLast30dMinor: 100_000,
        repaidLast30dCount: 1,
        counterpartyCount: 1
      },
      agingBuckets: [
        {
          bucket: "lt_30d",
          label: "< 30 days",
          count: 1,
          outstandingMinor: 300_000,
          sharePct: 100
        },
        { bucket: "d30_90", label: "30–90 days", count: 0, outstandingMinor: 0, sharePct: 0 },
        { bucket: "gt_90d", label: "90+ days", count: 0, outstandingMinor: 0, sharePct: 0 }
      ],
      byCounterparty: [
        {
          counterpartyName: "Rohan",
          activeCount: 1,
          settledCount: 0,
          outstandingMinor: 300_000,
          confirmedRepaidMinor: 100_000,
          recoveryRatePct: 25,
          overdueCount: 0,
          shareOfOutstandingPct: 100
        }
      ]
    });

    render(
      <ReceivableManager initialActive={page} initialSummary={summary} initialOverview={overview} />
    );

    expect(screen.getByRole("heading", { name: "Debt Given" })).toBeVisible();
    expect(screen.getByText("Recovery Rate")).toBeVisible();
    expect(screen.getByText("Receivables Recovery")).toBeVisible();
    expect(screen.getByText("Active receivables by age since lending")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "By Person" }));
    expect(screen.getByText("Outstanding vs recovered by person")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Record repayment" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Repay Rohan");

    await user.click(screen.getByRole("button", { name: "Settled" }));
    expect(mocks.push).toHaveBeenCalledWith("/debts-given?status=settled");
  });

  it("renders ReceivableDetail recovery hero and 4 KPI cards", () => {
    render(<ReceivableDetail initialReceivable={rec} />);

    expect(screen.getByRole("heading", { name: "Rohan" })).toBeVisible();
    expect(screen.getByText("Counterparty Balance")).toBeVisible();
    expect(screen.getByText("25%")).toBeVisible();
    expect(screen.getByText("Due Date")).toBeVisible();
    expect(screen.getByText("Event list")).toBeVisible();
  });
});
