"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  ReceivableSummarySchema,
  ReceivablesOverviewSchema,
  type ReceivableSummary,
  type ReceivablesOverview
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useReceivableSummary(
  initialData?: ReceivableSummary
): UseQueryResult<ReceivableSummary, Error> {
  return useQuery({
    queryKey: qk.receivableSummary(),
    ...(initialData === undefined ? {} : { initialData }),
    queryFn: async (): Promise<ReceivableSummary> => {
      const result = await apiClient.GET("/v1/receivables/summary");
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = ReceivableSummarySchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}

export function useReceivablesOverview(
  initialOverview: ReceivablesOverview | null
): UseQueryResult<ReceivablesOverview, Error> {
  return useQuery({
    queryKey: qk.receivableOverview(),
    ...(initialOverview === null ? {} : { initialData: initialOverview }),
    queryFn: async (): Promise<ReceivablesOverview> => {
      try {
        const result = await apiClient.GET("/v1/receivables/overview");
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = ReceivablesOverviewSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
