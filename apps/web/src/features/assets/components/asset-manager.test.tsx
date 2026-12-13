import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Asset, AssetsOverview, AssetsOverviewRange, NetWorth } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AssetManager } from "./asset-manager";

const mocks = vi.hoisted(() => {
  const assets: Asset[] = [];
  const overview: { current: AssetsOverview | undefined } = { current: undefined };
  return {
    assets,
    overview,
    closeMutateAsync: vi.fn(),
    closePending: false,
    createAssetMutateAsync: vi.fn(),
    createValuationMutateAsync: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn()
  };
});

vi.mock("../hooks/use-assets", () => ({ useAssets: () => ({ data: mocks.assets }) }));
vi.mock("../hooks/use-assets-overview", () => ({
  useAssetsOverview: (_range: AssetsOverviewRange, initialData?: AssetsOverview | null) => ({
    data: mocks.overview.current ?? initialData ?? undefined
  })
}));
vi.mock("@/features/net-worth/hooks/use-net-worth", () => ({
  useNetWorth: () => ({ data: undefined })
}));
vi.mock("../hooks/use-asset-mutations", () => ({
  useCloseAsset: () => ({ mutateAsync: mocks.closeMutateAsync, isPending: mocks.closePending }),
  useCreateAsset: () => ({ mutateAsync: mocks.createAssetMutateAsync, isPending: false }),
  useCreateValuation: () => ({ mutateAsync: mocks.createValuationMutateAsync, isPending: false })
}));
vi.mock("../hooks/use-valuations", () => ({
  useValuations: () => ({
    data: { items: [], pageInfo: { nextCursor: null, hasMore: false, limit: 50 } }
  })
}));
vi.mock("../hooks/use-asset-fundings", () => ({
  useAssetFundings: () => ({
    data: { items: [], pageInfo: { nextCursor: null, hasMore: false, limit: 50 } },
    isLoading: false,
    isError: false
  })
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError }
}));

function makeAsset(overrides: Partial<Asset> = {}): Asset {
  return {
    id: "507f1f77bcf86cd799439021",
    userId: "u1",
    kind: "fixed_deposit",
    name: "HDFC FD 2025",
    openedAt: new Date("2025-04-01T00:00:00.000Z"),
    isClosed: false,
    createdAt: new Date("2025-04-01T00:00:00.000Z"),
    updatedAt: new Date("2025-04-01T00:00:00.000Z"),
    ...overrides
  };
}

const netWorth: NetWorth = {
  asOf: new Date("2026-07-18T00:00:00.000Z"),
  netWorthMinor: 0,
  accounts: [],
  assets: [],
  receivables: []
};

describe("AssetManager", () => {
  beforeEach(() => {
    mocks.assets = [];
    mocks.overview.current = undefined;
    mocks.closeMutateAsync.mockReset();
    mocks.closePending = false;
    mocks.createAssetMutateAsync.mockReset();
    mocks.createValuationMutateAsync.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
  });

  it("shows an empty state with no assets", () => {
    render(<AssetManager initialAssets={[]} initialNetWorth={null} />);
    expect(screen.getByText("No active assets")).toBeVisible();
  });

  it("lists assets by kind filter and opens the create drawer", async () => {
    const user = userEvent.setup();
    mocks.assets = [
      makeAsset(),
      makeAsset({ id: "507f1f77bcf86cd799439022", kind: "gold", name: "Gold coins" })
    ];
    render(<AssetManager initialAssets={mocks.assets} initialNetWorth={netWorth} />);

    expect(screen.getByText("HDFC FD 2025")).toBeVisible();
    expect(screen.getByText("Gold coins")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^Gold/ }));
    expect(screen.getByText("Gold coins")).toBeVisible();
    expect(screen.queryByText("HDFC FD 2025")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /New asset/ }));
    expect(screen.getByRole("heading", { name: "New asset" })).toBeVisible();
  });

  it("opens the add-valuation dialog and links card to asset details", async () => {
    const user = userEvent.setup();
    mocks.assets = [makeAsset()];
    render(<AssetManager initialAssets={mocks.assets} initialNetWorth={netWorth} />);

    await user.click(screen.getByRole("button", { name: "+ Add valuation" }));
    expect(screen.getByText(/A new point-in-time value for/)).toBeVisible();
    expect(screen.getByText("HDFC FD 2025", { selector: "strong" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    const detailLink = screen.getByRole("link", { name: "View details for HDFC FD 2025" });
    expect(detailLink).toHaveAttribute("href", `/assets/${mocks.assets[0]?.id}`);
  });

  it("renders KPI strip, stale alert, analytics panel, and range switcher when overview is provided", async () => {
    const user = userEvent.setup();
    const asset = makeAsset();
    mocks.assets = [asset];
    mocks.overview.current = {
      range: "90d",
      asOf: new Date("2026-07-18T00:00:00.000Z"),
      netWorth,
      summary: {
        netWorthMinor: 520_000_00,
        accountsMinor: 100_000_00,
        receivablesMinor: 0,
        grossAssetsMinor: 420_000_00,
        liabilitiesMinor: 0,
        netAssetsMinor: 420_000_00,
        investedCostMinor: 380_000_00,
        unrealizedGainMinor: 40_000_00,
        unrealizedGainPct: 10.53,
        activeCount: 1,
        staleCount: 1
      },
      byKind: [
        {
          kind: "fixed_deposit",
          count: 1,
          investedCostMinor: 380_000_00,
          currentValueMinor: 420_000_00,
          unrealizedGainMinor: 40_000_00,
          unrealizedGainPct: 10.53,
          staleCount: 1
        }
      ],
      history: [
        {
          date: "2026-07-18",
          label: "18 Jul",
          assetsMinor: 420_000_00,
          investedCostMinor: 380_000_00,
          netWorthMinor: 520_000_00
        }
      ],
      assets: [
        {
          asset,
          currentValueMinor: 420_000_00,
          investedCostMinor: 380_000_00,
          unrealizedGainMinor: 40_000_00,
          unrealizedGainPct: 10.53,
          valuedAt: new Date("2026-05-01T00:00:00.000Z"),
          latestSource: "manual",
          isStale: true,
          sparklineMinor: [380_000_00, 420_000_00]
        }
      ]
    };

    render(
      <AssetManager
        initialAssets={[asset]}
        initialNetWorth={netWorth}
        initialOverview={mocks.overview.current}
      />
    );

    expect(screen.getByText(/1 holding has stale valuations/i)).toBeVisible();
    expect(screen.getByText("STALE >30D")).toBeVisible();
    expect(screen.getByText("Net worth vs invested cost")).toBeVisible();

    const oneYearButton = screen.getByRole("button", { name: "1Y" });
    await user.click(oneYearButton);
    expect(oneYearButton).toHaveAttribute("aria-pressed", "true");
  });
});
