import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { readyOverview } from "../__tests__/overview-fixture";
import { useCashflowOverview, useRecomputeCashflowForecast } from "./use-cashflow-overview";

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: mocks }));

function wrapper({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {children}
    </QueryClientProvider>
  );
}

describe("useCashflowOverview", () => {
  beforeEach(() => {
    mocks.GET.mockReset();
    mocks.POST.mockReset();
  });

  it("fetches the requested horizon and parses dates", async () => {
    mocks.GET.mockResolvedValue({
      data: JSON.parse(JSON.stringify(readyOverview())),
      response: new Response(null, { status: 200 })
    });
    const hook = renderHook(() => useCashflowOverview(90), { wrapper });
    await waitFor(() => expect(hook.result.current.isSuccess).toBe(true));
    expect(mocks.GET).toHaveBeenCalledWith("/v1/insights/cash-flow-forecast/overview", {
      params: { query: { days: 90 } }
    });
    const data = hook.result.current.data;
    if (data?.status !== "ready") throw new Error("expected ready overview");
    expect(data.forecast.computedAt).toBeInstanceOf(Date);
  });

  it("surfaces schema mismatches as errors instead of passing data through", async () => {
    mocks.GET.mockResolvedValue({
      data: { status: "ready" },
      response: new Response(null, { status: 200 })
    });
    const hook = renderHook(() => useCashflowOverview(30), { wrapper });
    await waitFor(() => expect(hook.result.current.isError).toBe(true));
  });
});

describe("useRecomputeCashflowForecast", () => {
  it("posts with an idempotency key and rotates it after success", async () => {
    const keys: string[] = [];
    mocks.POST.mockImplementation(
      async (_path: string, init: { params: { header: { "Idempotency-Key": string } } }) => {
        keys.push(init.params.header["Idempotency-Key"]);
        return {
          data: { status: "queued", requestedAt: "2026-08-16T00:00:00.000Z" },
          response: new Response(null, { status: 202 })
        };
      }
    );
    const hook = renderHook(() => useRecomputeCashflowForecast(), { wrapper });
    await hook.result.current.mutateAsync(undefined);
    await waitFor(() => expect(hook.result.current.isSuccess).toBe(true));
    await waitFor(() => {
      hook.rerender();
      return expect(hook.result.current.isPending).toBe(false);
    });
    await hook.result.current.mutateAsync(undefined);
    expect(mocks.POST).toHaveBeenCalledWith("/v1/insights/cash-flow-forecast/recompute", {
      params: { header: { "Idempotency-Key": expect.any(String) } }
    });
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });
});
