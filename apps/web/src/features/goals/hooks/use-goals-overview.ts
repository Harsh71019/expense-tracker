"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { GoalsOverviewSchema, type GoalsOverview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useGoalsOverview(
  initialData?: GoalsOverview | null
): UseQueryResult<GoalsOverview, Error> {
  return useQuery({
    queryKey: qk.goalsOverview(),
    ...(initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<GoalsOverview> => {
      const result = await apiClient.GET("/v1/goals/overview");
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = GoalsOverviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
