import { beforeEach, describe, expect, it, vi } from "vitest";

import { PENDING_OVERVIEW, readyOverview } from "../__tests__/overview-fixture";

const mocks = vi.hoisted(() => ({ GET: vi.fn(), getServerApiClient: vi.fn() }));
vi.mock("@/lib/api/server", () => ({ getServerApiClient: mocks.getServerApiClient }));

describe("getCashflowOverview", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.GET.mockReset();
    mocks.getServerApiClient.mockReset();
    mocks.getServerApiClient.mockResolvedValue({ GET: mocks.GET });
  });

  it("requests the horizon and returns the parsed overview", async () => {
    mocks.GET.mockResolvedValue({
      data: JSON.parse(JSON.stringify(readyOverview())),
      error: undefined,
      response: new Response(null, { status: 200 })
    });
    const { getCashflowOverview } = await import("./get-cashflow-overview");
    const overview = await getCashflowOverview(60);
    expect(mocks.GET).toHaveBeenCalledWith("/v1/insights/cash-flow-forecast/overview", {
      params: { query: { days: 60 } }
    });
    expect(overview?.status).toBe("ready");
    if (overview?.status === "ready") expect(overview.forecast.asOf).toBeInstanceOf(Date);
  });

  it("passes the pending state through", async () => {
    mocks.GET.mockResolvedValue({
      data: PENDING_OVERVIEW,
      error: undefined,
      response: new Response(null, { status: 200 })
    });
    const { getCashflowOverview } = await import("./get-cashflow-overview");
    await expect(getCashflowOverview(30)).resolves.toEqual(PENDING_OVERVIEW);
  });

  it("fails soft to null on API errors, invalid payloads, and network failures", async () => {
    const { getCashflowOverview } = await import("./get-cashflow-overview");
    mocks.GET.mockResolvedValueOnce({
      data: undefined,
      error: { title: "boom" },
      response: new Response(null, { status: 500 })
    });
    await expect(getCashflowOverview(30)).resolves.toBeNull();

    vi.resetModules();
    const second = await import("./get-cashflow-overview");
    mocks.GET.mockResolvedValueOnce({
      data: { status: "ready" },
      error: undefined,
      response: new Response(null, { status: 200 })
    });
    await expect(second.getCashflowOverview(30)).resolves.toBeNull();

    vi.resetModules();
    const third = await import("./get-cashflow-overview");
    mocks.GET.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(third.getCashflowOverview(30)).resolves.toBeNull();
  });
});
