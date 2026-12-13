"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { TransactionPageSchema, type Transaction } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";

export function useCardTransactions(
  accountId: string | undefined,
  enabled = true
): UseQueryResult<readonly Transaction[], Error> {
  return useQuery({
    queryKey: ["emis", "card-transactions", accountId ?? "none"],
    enabled: enabled && accountId !== undefined && accountId.length > 0,
    queryFn: async (): Promise<readonly Transaction[]> => {
      if (accountId === undefined || accountId.length === 0) return [];
      try {
        const result = await apiClient.GET("/v1/transactions", {
          params: {
            query: {
              accountId,
              limit: 200
            }
          }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = TransactionPageSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data.items.filter((txn) => txn.status === "posted");
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
