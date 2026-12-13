"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { ReportsOverviewSchema, type ReportsOverview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useReportsOverview(
  month: string,
  initialData?: ReportsOverview | null
): UseQueryResult<ReportsOverview, Error> {
  return useQuery({
    queryKey: qk.reportsOverview(month),
    ...(initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<ReportsOverview> => {
      const result = await apiClient.GET("/v1/reports/overview", {
        params: { query: { month } }
      });
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = ReportsOverviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
