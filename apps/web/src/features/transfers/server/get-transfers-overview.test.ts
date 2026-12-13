import { TransfersOverviewSchema } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getTransfersOverview } from "./get-transfers-overview";

const mocks = vi.hoisted(() => ({ GET: vi.fn(), debug: vi.fn() }));
vi.mock("@/lib/api/server", () => ({
  getServerApiClient: async () => ({ GET: mocks.GET })
}));
vi.mock("@/lib/debug", () => ({ debug: { api: mocks.debug } }));

describe("getTransfersOverview", () => {
  beforeEach(() => {
    mocks.GET.mockReset();
    mocks.debug.mockReset();
  });

  it("loads and validates transfers overview and fails closed on invalid payloads", async () => {
    const overview = TransfersOverviewSchema.parse({
      range: "90d",
      from: new Date("2026-09-14T00:00:00.000Z"),
      to: new Date("2026-12-13T23:59:59.000Z"),
      bucket: "day",
      summary: {
        totalMovedMinor: 0,
        transferCount: 0,
        avgTransferMinor: 0,
        largestTransferMinor: 0,
        cardRepaymentsMinor: 0,
        cardRepaymentsCount: 0,
        investmentsMinor: 0,
        investmentsCount: 0,
        savingsSweepsMinor: 0,
        savingsSweepsCount: 0,
        uniqueCorridorsCount: 0,
        lifetimeTransferCount: 0
      },
      corridors: [],
      flowSeries: []
    });

    mocks.GET.mockResolvedValueOnce({ data: overview }).mockResolvedValueOnce({ data: { bad: 1 } });

    await expect(getTransfersOverview("90d")).resolves.toEqual(overview);
    await expect(getTransfersOverview("30d")).resolves.toBeNull();
    expect(mocks.GET).toHaveBeenCalledWith("/v1/transfers/overview", {
      params: { query: { range: "90d" } }
    });
    expect(mocks.debug).toHaveBeenCalled();
  });
});
