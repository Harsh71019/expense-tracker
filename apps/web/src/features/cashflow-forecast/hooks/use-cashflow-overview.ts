"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from "@tanstack/react-query";
import {
  CashflowForecastOverviewSchema,
  CashflowForecastRecomputeResponseSchema,
  type CashflowForecastHorizon,
  type CashflowForecastOverview,
  type CashflowForecastRecomputeResponse
} from "@treasury-ops/shared";
import { useState } from "react";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";
import { generateRequestId } from "@/lib/request-id";

export type UseCashflowOverviewOptions = Readonly<{
  initialData?: CashflowForecastOverview | null;
  /** Poll interval while waiting for a recompute to land; false disables polling. */
  refetchInterval?: number | false;
}>;

export function useCashflowOverview(
  days: CashflowForecastHorizon,
  options: UseCashflowOverviewOptions = {}
): UseQueryResult<CashflowForecastOverview, Error> {
  const { initialData, refetchInterval = false } = options;
  return useQuery({
    queryKey: qk.cashflowForecastOverview(days),
    queryFn: async (): Promise<CashflowForecastOverview> => {
      try {
        const result = await apiClient.GET("/v1/insights/cash-flow-forecast/overview", {
          params: { query: { days } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = CashflowForecastOverviewSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    refetchInterval,
    ...(initialData === undefined || initialData === null ? {} : { initialData })
  });
}

/**
 * Queues an on-demand forecast recompute. One idempotency key is kept across
 * retries of the same click (AGENTS.md §6) and rotated only after success.
 */
export function useRecomputeCashflowForecast(): UseMutationResult<
  CashflowForecastRecomputeResponse,
  Error,
  undefined
> {
  const client = useQueryClient();
  const [key, setKey] = useState(generateRequestId);
  return useMutation<CashflowForecastRecomputeResponse, Error, undefined>({
    mutationFn: async (): Promise<CashflowForecastRecomputeResponse> => {
      try {
        const result = await apiClient.POST("/v1/insights/cash-flow-forecast/recompute", {
          params: { header: { "Idempotency-Key": key } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = CashflowForecastRecomputeResponseSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    onSuccess: async () => {
      setKey(generateRequestId());
      await client.invalidateQueries({ queryKey: qk.cashflowForecast() });
    }
  });
}
