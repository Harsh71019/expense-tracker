"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  SpendingWarningsOverviewSchema,
  type SpendingWarningsOverview
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useSpendingWarningsOverview(
  initialData?: SpendingWarningsOverview | null
): UseQueryResult<SpendingWarningsOverview, Error> {
  return useQuery({
    queryKey: qk.spendingWarningsOverview(),
    ...(initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<SpendingWarningsOverview> => {
      const result = await apiClient.GET("/v1/spending-warnings/overview");
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = SpendingWarningsOverviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
