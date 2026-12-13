"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { LifetimeStatsSchema, type LifetimeStats } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useLifetimeStats(
  initialData?: LifetimeStats | null
): UseQueryResult<LifetimeStats, Error> {
  return useQuery({
    queryKey: qk.lifetimeStats(),
    ...(initialData !== undefined && initialData !== null ? { initialData } : {}),
    queryFn: async (): Promise<LifetimeStats> => {
      try {
        const result = await apiClient.GET("/v1/dashboard/lifetime-stats");
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = LifetimeStatsSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
