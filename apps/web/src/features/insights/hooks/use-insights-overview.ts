"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { InsightsOverviewSchema, type InsightsOverview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useInsightsOverview(
  initialData?: InsightsOverview | null
): UseQueryResult<InsightsOverview, Error> {
  return useQuery({
    queryKey: qk.insightsOverview(),
    ...(initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<InsightsOverview> => {
      const result = await apiClient.GET("/v1/insights/overview");
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = InsightsOverviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
