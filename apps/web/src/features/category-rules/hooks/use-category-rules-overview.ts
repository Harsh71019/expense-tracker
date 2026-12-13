"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { CategoryRulesOverviewSchema, type CategoryRulesOverview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useCategoryRulesOverview(
  initialData?: CategoryRulesOverview | null
): UseQueryResult<CategoryRulesOverview, Error> {
  return useQuery({
    queryKey: qk.categoryRulesOverview(),
    ...(initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<CategoryRulesOverview> => {
      const result = await apiClient.GET("/v1/category-rules/overview");
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = CategoryRulesOverviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
