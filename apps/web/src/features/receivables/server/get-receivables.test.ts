import { ReceivablesOverviewSchema } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getReceivablesOverview } from "./get-receivables";

const mocks = vi.hoisted(() => ({ GET: vi.fn() }));
vi.mock("@/lib/api/server", () => ({
  getServerApiClient: async () => ({ GET: mocks.GET })
}));

describe("getReceivablesOverview", () => {
  beforeEach(() => {
    mocks.GET.mockReset();
  });

  it("loads and validates receivables overview and returns null on malformed payloads", async () => {
    const overview = ReceivablesOverviewSchema.parse({
      summary: {
        totalOutstandingMinor: 0,
        totalConfirmedRepaidMinor: 0,
        totalOriginalPrincipalMinor: 0,
        recoveryRatePct: 0,
        activeCount: 0,
        settledCount: 0,
        cancelledCount: 0,
        overdueCount: 0,
        overdueMinor: 0,
        repaidLast30dMinor: 0,
        repaidLast30dCount: 0,
        counterpartyCount: 0
      },
      agingBuckets: [],
      byCounterparty: []
    });

    mocks.GET.mockResolvedValueOnce({ data: overview }).mockResolvedValueOnce({ data: { bad: 1 } });

    await expect(getReceivablesOverview()).resolves.toEqual(overview);
    await expect(getReceivablesOverview()).resolves.toBeNull();
    expect(mocks.GET).toHaveBeenCalledWith("/v1/receivables/overview");
  });
});
