import { fireEvent, render, screen, within } from "@testing-library/react";
import type { CashflowForecastOverview } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { PENDING_OVERVIEW, readyOverview } from "../__tests__/overview-fixture";
import { CashflowWorkspace } from "./cashflow-workspace";

const mocks = vi.hoisted(() => ({
  overview: vi.fn(),
  mutate: vi.fn(),
  refetch: vi.fn()
}));

vi.mock("../hooks/use-cashflow-overview", () => ({
  useCashflowOverview: (days: number, options: unknown) => mocks.overview(days, options),
  useRecomputeCashflowForecast: () => ({ mutate: mocks.mutate, isPending: false })
}));

// Recharts needs layout APIs jsdom lacks; the chart has its own coverage via the table view.
vi.mock("./cashflow-forecast-chart", () => ({
  CashflowForecastChart: () => <div data-testid="trajectory-chart" />
}));

function renderWorkspace(
  overview: CashflowForecastOverview | null,
  initialDays: 30 | 60 | 90 = 30
) {
  mocks.overview.mockReturnValue({
    data: overview ?? undefined,
    isError: false,
    refetch: mocks.refetch
  });
  return render(
    <PrivacyProvider>
      <CashflowWorkspace initialDays={initialDays} initialOverview={overview} />
    </PrivacyProvider>
  );
}

describe("CashflowWorkspace", () => {
  beforeEach(() => {
    mocks.overview.mockReset();
    mocks.mutate.mockReset();
  });

  it("renders the KPI strip, runway verdict, chart, events, and evidence for a ready overview", () => {
    renderWorkspace(readyOverview());
    expect(screen.getByRole("heading", { level: 1, name: "Cash-flow forecast" })).toBeVisible();
    expect(screen.getByText("Starting cash")).toBeVisible();
    expect(screen.getByText("Lowest point")).toBeVisible();
    expect(screen.getByText("Runway clear")).toBeVisible();
    expect(screen.getByTestId("trajectory-chart")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What is coming up" })).toBeVisible();
    expect(screen.getByText("Acme Payroll")).toBeVisible();
    expect(screen.getByText("HDFC Regalia bill")).toBeVisible();
    expect(screen.getByRole("heading", { name: "How the forecast moved" })).toBeVisible();
  });

  it("filters scheduled events from the hero breakdown", () => {
    renderWorkspace(readyOverview());
    fireEvent.click(screen.getByRole("button", { name: /Card bills.*₹/ }));
    const events = screen.getByRole("region", { name: "What is coming up" });
    expect(within(events).getByText("HDFC Regalia bill")).toBeVisible();
    expect(within(events).queryByText("Acme Payroll")).not.toBeInTheDocument();
  });

  it("shows the first ten days of events and expands on request", () => {
    const base = readyOverview();
    if (base.status !== "ready") throw new Error("fixture must be ready");
    const template = base.events[1];
    if (template === undefined) throw new Error("fixture needs events");
    const events = Array.from({ length: 12 }, (_, day) => ({
      ...template,
      date: `2026-08-${String(17 + day).padStart(2, "0")}`,
      label: `Stream ${day + 1}`
    }));
    renderWorkspace(readyOverview({ events }));
    expect(screen.queryByText("Stream 12")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show 2 more days" }));
    expect(screen.getByText("Stream 12")).toBeVisible();
  });

  it("flags a projected shortfall", () => {
    const base = readyOverview();
    if (base.status !== "ready") throw new Error("fixture must be ready");
    renderWorkspace(
      readyOverview({
        summary: { ...base.summary, firstNegativeDate: "2026-08-28", daysBelowZero: 3 }
      })
    );
    expect(screen.getByText("Shortfall projected")).toBeVisible();
    expect(screen.getByText(/projected to go negative/)).toBeVisible();
  });

  it("explains a horizon fallback when the requested snapshot does not exist yet", () => {
    renderWorkspace(readyOverview(), 90);
    expect(screen.getByText(/No 90-day snapshot has been computed yet/)).toBeVisible();
  });

  it("switches horizon through the segmented control and keeps the URL in sync", () => {
    renderWorkspace(readyOverview());
    fireEvent.click(screen.getByRole("button", { name: "60D" }));
    expect(mocks.overview).toHaveBeenLastCalledWith(60, expect.anything());
    expect(window.location.search).toBe("?days=60");
  });

  it("offers a recompute when no snapshot exists yet", () => {
    renderWorkspace(PENDING_OVERVIEW);
    expect(screen.getByText("Cash-flow forecast is not ready yet")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Compute forecast/ }));
    expect(mocks.mutate).toHaveBeenCalledTimes(1);
  });

  it("shows a retry state when the overview cannot load", () => {
    mocks.overview.mockReturnValue({ data: undefined, isError: true, refetch: mocks.refetch });
    render(
      <PrivacyProvider>
        <CashflowWorkspace initialDays={30} initialOverview={null} />
      </PrivacyProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalled();
  });
});
