import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import CashflowForecastRoute from "./page";

const mocks = vi.hoisted(() => ({ getCashflowOverview: vi.fn() }));
vi.mock("@/features/cashflow-forecast/server/get-cashflow-overview", () => ({
  getCashflowOverview: mocks.getCashflowOverview
}));
vi.mock("@/features/cashflow-forecast/components/cashflow-workspace", () => ({
  CashflowWorkspace: ({ initialDays }: Readonly<{ initialDays: number }>) => (
    <p>Selected {initialDays}</p>
  )
}));

describe("CashflowForecastRoute", () => {
  it("accepts only 30, 60, and 90-day URL selections and defaults safely to 30", async () => {
    mocks.getCashflowOverview.mockResolvedValue(null);
    render(await CashflowForecastRoute({ searchParams: Promise.resolve({ days: "90" }) }));
    expect(screen.getByText("Selected 90")).toBeVisible();
    expect(mocks.getCashflowOverview).toHaveBeenLastCalledWith(90);

    render(await CashflowForecastRoute({ searchParams: Promise.resolve({ days: "unsupported" }) }));
    expect(screen.getByText("Selected 30")).toBeVisible();
    expect(mocks.getCashflowOverview).toHaveBeenLastCalledWith(30);
  });
});
