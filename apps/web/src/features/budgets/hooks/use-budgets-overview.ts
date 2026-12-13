"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { BudgetsOverviewResponseSchema, type BudgetsOverviewResponse } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useBudgetsOverview(
  period: string | undefined,
  includeArchived: boolean,
  initialData?: BudgetsOverviewResponse | null,
  initialPeriod?: string
): UseQueryResult<BudgetsOverviewResponse, Error> {
  const canUseInitial =
    initialData != null && !includeArchived && (period === undefined || period === initialPeriod);

  return useQuery({
    queryKey: qk.budgetsOverview(period, includeArchived),
    ...(canUseInitial ? { initialData } : {}),
    queryFn: async (): Promise<BudgetsOverviewResponse> => {
      const result = await apiClient.GET("/v1/budgets/overview", {
        params: {
          query: {
            ...(period === undefined ? {} : { period }),
            includeArchived: includeArchived ? "true" : "false"
          }
        }
      });
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = BudgetsOverviewResponseSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
