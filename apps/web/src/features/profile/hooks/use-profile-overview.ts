"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { ProfileOverviewSchema, type ProfileOverview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useProfileOverview(
  initialOverview: ProfileOverview | null
): UseQueryResult<ProfileOverview | null, Error> {
  return useQuery({
    queryKey: qk.profileOverview(),
    initialData: initialOverview,
    queryFn: async (): Promise<ProfileOverview | null> => {
      try {
        const result = await apiClient.GET("/v1/profile/overview");
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = ProfileOverviewSchema.safeParse(result.data);
        return parsed.success ? parsed.data : null;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
