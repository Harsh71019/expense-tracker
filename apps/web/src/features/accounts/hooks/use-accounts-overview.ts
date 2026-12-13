"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  AccountsOverviewSchema,
  type AccountsOverview,
  type AccountsOverviewRange
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useAccountsOverview(
  range: AccountsOverviewRange,
  includeArchived: boolean,
  initialData?: AccountsOverview | null
): UseQueryResult<AccountsOverview, Error> {
  return useQuery({
    queryKey: qk.accountsOverview(range, includeArchived),
    ...(initialData != null && range === initialData.range && !includeArchived
      ? { initialData }
      : {}),
    queryFn: async (): Promise<AccountsOverview> => {
      try {
        const result = await apiClient.GET("/v1/accounts/overview", {
          params: {
            query: {
              range,
              includeArchived: includeArchived ? "true" : "false"
            }
          }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = AccountsOverviewSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
