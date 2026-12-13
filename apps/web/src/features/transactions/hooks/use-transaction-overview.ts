"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  TransactionOverviewSchema,
  type TransactionOverview,
  type TransactionOverviewRange
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useTransactionOverview(
  range: TransactionOverviewRange,
  initialData: TransactionOverview | null
): UseQueryResult<TransactionOverview, Error> {
  const isInitialRange = initialData !== null && initialData.range === range;

  return useQuery({
    queryKey: qk.transactionOverview(range),
    ...(isInitialRange ? { initialData } : {}),
    queryFn: async (): Promise<TransactionOverview> => {
      try {
        const result = await apiClient.GET("/v1/transactions/overview", {
          params: { query: { range } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = TransactionOverviewSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
