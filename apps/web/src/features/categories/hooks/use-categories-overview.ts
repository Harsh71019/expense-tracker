"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { CategoriesOverviewSchema, type CategoriesOverview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useCategoriesOverview(
  period?: string,
  initialData?: CategoriesOverview | null
): UseQueryResult<CategoriesOverview, Error> {
  return useQuery({
    queryKey: qk.categoriesOverview(period),
    ...(initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<CategoriesOverview> => {
      const result = await apiClient.GET("/v1/categories/overview", {
        params: { query: period === undefined ? {} : { period } }
      });
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = CategoriesOverviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
