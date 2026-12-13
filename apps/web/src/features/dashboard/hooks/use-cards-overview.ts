"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { CardsOverviewSchema, type CardsOverview, type Month } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useCardsOverview(
  period: Month | undefined,
  initialData?: CardsOverview | null
): UseQueryResult<CardsOverview, Error> {
  const useInitial =
    initialData !== undefined &&
    initialData !== null &&
    (period === undefined || initialData.period === period);

  return useQuery({
    queryKey: qk.cardsOverview(period),
    ...(useInitial ? { initialData } : {}),
    queryFn: async (): Promise<CardsOverview> => {
      try {
        const result = await apiClient.GET("/v1/dashboard/cards-overview", {
          params: { query: period === undefined ? {} : { period } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = CardsOverviewSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
