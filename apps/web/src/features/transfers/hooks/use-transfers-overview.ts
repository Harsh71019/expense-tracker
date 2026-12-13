"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  TransfersOverviewSchema,
  type TransfersOverview,
  type TransfersOverviewRange
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useTransfersOverview(
  range: TransfersOverviewRange,
  initialOverview: TransfersOverview | null
): UseQueryResult<TransfersOverview, Error> {
  return useQuery({
    queryKey: qk.transfersOverview(range),
    ...(initialOverview !== null && initialOverview.range === range
      ? { initialData: initialOverview }
      : {}),
    queryFn: async (): Promise<TransfersOverview> => {
      try {
        const result = await apiClient.GET("/v1/transfers/overview", {
          params: { query: { range } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = TransfersOverviewSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
