"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { MonthlyPaceSchema, type Month, type MonthlyPace } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useMonthlyPace(
  period: Month | undefined,
  initialData?: MonthlyPace | null
): UseQueryResult<MonthlyPace, Error> {
  const useInitial =
    initialData !== undefined &&
    initialData !== null &&
    (period === undefined || initialData.period === period);

  return useQuery({
    queryKey: qk.monthlyPace(period),
    ...(useInitial ? { initialData } : {}),
    queryFn: async (): Promise<MonthlyPace> => {
      try {
        const result = await apiClient.GET("/v1/dashboard/monthly-pace", {
          params: { query: period === undefined ? {} : { period } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = MonthlyPaceSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
