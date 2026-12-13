"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  SpendingQuotesResponseSchema,
  type Month,
  type SpendingQuotesResponse
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useSpendingQuotes(
  period: Month | undefined,
  initialData?: SpendingQuotesResponse | null
): UseQueryResult<SpendingQuotesResponse, Error> {
  const useInitial = initialData !== undefined && initialData !== null;

  return useQuery({
    queryKey: qk.spendingQuotes(period),
    ...(useInitial ? { initialData } : {}),
    queryFn: async (): Promise<SpendingQuotesResponse> => {
      try {
        const result = await apiClient.GET("/v1/dashboard/spending-quotes", {
          params: { query: period === undefined ? {} : { period } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = SpendingQuotesResponseSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
