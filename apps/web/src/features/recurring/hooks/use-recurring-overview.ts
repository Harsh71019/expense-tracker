"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { RecurringOverviewSchema, type RecurringOverview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useRecurringOverview(
  initialOverview: RecurringOverview | null
): UseQueryResult<RecurringOverview, Error> {
  return useQuery({
    queryKey: qk.recurringOverview(),
    ...(initialOverview === null ? {} : { initialData: initialOverview }),
    queryFn: async (): Promise<RecurringOverview> => {
      try {
        const result = await apiClient.GET("/v1/recurring/overview");
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = RecurringOverviewSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
