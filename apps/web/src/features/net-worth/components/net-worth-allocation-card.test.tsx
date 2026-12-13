import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { NetWorth } from "@treasury-ops/shared";
import { describe, expect, it } from "vitest";

import { NetWorthAllocationCard } from "./net-worth-allocation-card";

const netWorth: NetWorth = {
  asOf: new Date("2026-07-18T00:00:00.000Z"),
  netWorthMinor: 1_800_000,
  accounts: [
    { accountId: "507f1f77bcf86cd799439011", name: "HDFC Savings", balanceMinor: 500_000 }
  ],
  assets: [
    {
      assetId: "507f1f77bcf86cd799439021",
      name: "HDFC FD",
      kind: "fixed_deposit",
      valueMinor: 1_200_000,
      valuedAt: new Date("2026-07-01T00:00:00.000Z")
    },
    {
      assetId: "507f1f77bcf86cd799439022",
      name: "Car loan",
      kind: "loan_liability",
      valueMinor: -200_000,
      valuedAt: new Date("2026-07-01T00:00:00.000Z")
    }
  ],
  receivables: [
    {
      receivableId: "507f1f77bcf86cd799439031",
      counterpartyName: "Rohan",
      outstandingMinor: 300_000,
      asOf: new Date("2026-07-01T00:00:00.000Z")
    }
  ]
};

describe("NetWorthAllocationCard", () => {
  it("renders positive allocation buckets and switches to table view", async () => {
    const user = userEvent.setup();
    render(<NetWorthAllocationCard netWorth={netWorth} />);

    expect(screen.getByRole("heading", { name: "Wealth allocation" })).toBeVisible();
    expect(
      screen.getByRole("img", { name: "Wealth allocation across accounts and assets" })
    ).toBeVisible();
    expect(screen.getByText("Fixed deposits")).toBeVisible();
    expect(screen.getByText("Cash & bank accounts")).toBeVisible();
    expect(screen.getByText("Debt given")).toBeVisible();
    expect(screen.queryByText("Liabilities")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Table" }));
    expect(screen.getByRole("table")).toBeVisible();
    expect(screen.getByText("₹12,000.00")).toBeVisible();
  });

  it("renders nothing when there are no positive holdings", () => {
    const emptyNetWorth: NetWorth = {
      asOf: new Date("2026-07-18T00:00:00.000Z"),
      netWorthMinor: 0,
      accounts: [],
      assets: [],
      receivables: []
    };
    const { container } = render(<NetWorthAllocationCard netWorth={emptyNetWorth} />);
    expect(container).toBeEmptyDOMElement();
  });
});
