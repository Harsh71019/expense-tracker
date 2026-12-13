"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  AssetsOverviewSchema,
  type AssetsOverview,
  type AssetsOverviewRange
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useAssetsOverview(
  range: AssetsOverviewRange,
  initialData?: AssetsOverview | null,
  initialRange: AssetsOverviewRange = "90d"
): UseQueryResult<AssetsOverview, Error> {
  return useQuery({
    queryKey: qk.assetsOverview(range),
    ...(range === initialRange && initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<AssetsOverview> => {
      const result = await apiClient.GET("/v1/assets/overview", {
        params: { query: { range } }
      });
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = AssetsOverviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
