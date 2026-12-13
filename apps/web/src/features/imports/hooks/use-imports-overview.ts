"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { ImportsOverviewSchema, type ImportsOverview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useImportsOverview(
  initialData?: ImportsOverview | null
): UseQueryResult<ImportsOverview, Error> {
  return useQuery({
    queryKey: qk.importsOverview(),
    ...(initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<ImportsOverview> => {
      const result = await apiClient.GET("/v1/imports/overview");
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = ImportsOverviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
