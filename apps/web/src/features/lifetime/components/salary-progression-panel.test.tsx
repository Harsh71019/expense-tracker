import type { LifetimeSalaryProgression } from "@treasury-ops/shared";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { SalaryProgressionPanel } from "./salary-progression-panel";

const syntheticProgression: LifetimeSalaryProgression = {
  totalMinor: 145_000_000,
  paycheckCount: 14,
  firstSalaryAt: new Date("2025-01-31T00:00:00.000Z"),
  latestSalaryAt: new Date("2026-02-28T00:00:00.000Z"),
  growthMultiple: 1.25,
  firstYearAvgMonthlyMinor: 10_000_000,
  latestYearAvgMonthlyMinor: 12_500_000,
  peakMonth: { month: "2026-02", amountMinor: 13_000_000 },
  yearly: [
    {
      year: 2025,
      totalMinor: 120_000_000,
      avgMonthlyMinor: 10_000_000,
      maxMonthMinor: 10_500_000,
      monthsPaid: 12,
      yoyGrowthPct: null
    },
    {
      year: 2026,
      totalMinor: 25_000_000,
      avgMonthlyMinor: 12_500_000,
      maxMonthMinor: 13_000_000,
      monthsPaid: 2,
      yoyGrowthPct: 25
    }
  ],
  monthly: [
    { month: "2026-01", amountMinor: 12_000_000, txnCount: 1 },
    { month: "2026-02", amountMinor: 13_000_000, txnCount: 1 }
  ]
};

afterEach(() => {
  window.localStorage.clear();
});

describe("SalaryProgressionPanel", () => {
  it("switches the table between Yearly and Monthly views when toggling granularity", async () => {
    const user = userEvent.setup();
    render(
      <PrivacyProvider>
        <SalaryProgressionPanel progression={syntheticProgression} />
      </PrivacyProvider>
    );

    await user.click(screen.getByRole("tab", { name: "Table" }));
    const yearlyTable = screen.getByRole("table");
    expect(within(yearlyTable).getByText("Annual Total")).toBeInTheDocument();
    expect(within(yearlyTable).getByText("2025")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Monthly" }));
    const monthlyTable = screen.getByRole("table");
    expect(within(monthlyTable).getByText("Month")).toBeInTheDocument();
    expect(within(monthlyTable).getByText("Credits")).toBeInTheDocument();
    expect(within(monthlyTable).queryByText("Annual Total")).not.toBeInTheDocument();
    expect(within(monthlyTable).getByText(/Jan 26/i)).toBeInTheDocument();
    expect(within(monthlyTable).getByText(/Feb 26/i)).toBeInTheDocument();
    expect(within(monthlyTable).getByText("+8%")).toBeInTheDocument();
  });

  it("masks salary amounts in Monthly table when privacy mode is enabled", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem("treasury-ops-privacy-mode", "true");
    render(
      <PrivacyProvider>
        <SalaryProgressionPanel progression={syntheticProgression} />
      </PrivacyProvider>
    );

    await user.click(screen.getByRole("tab", { name: "Table" }));
    await user.click(screen.getByRole("button", { name: "Monthly" }));

    const table = screen.getByRole("table");
    expect(table.textContent).not.toContain("1,20,000");
    expect(table.textContent).not.toContain("1,30,000");
    expect(table.textContent).toContain("₹ ••••");
  });
});
