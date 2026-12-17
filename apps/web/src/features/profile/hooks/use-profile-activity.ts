"use client";

import {
  useInfiniteQuery,
  type InfiniteData,
  type UseInfiniteQueryResult
} from "@tanstack/react-query";
import { ProfileActivityPageSchema, type ProfileActivityPage } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useProfileActivity(
  initialPage: ProfileActivityPage | null,
  limit = 10
): UseInfiniteQueryResult<InfiniteData<ProfileActivityPage, string | undefined>, Error> {
  return useInfiniteQuery<
    ProfileActivityPage,
    Error,
    InfiniteData<ProfileActivityPage, string | undefined>,
    ReturnType<typeof qk.profileActivity>,
    string | undefined
  >({
    queryKey: qk.profileActivity(limit),
    initialPageParam: undefined,
    ...(initialPage === null
      ? {}
      : {
          initialData: {
            pages: [initialPage],
            pageParams: [undefined]
          }
        }),
    queryFn: async ({ pageParam }): Promise<ProfileActivityPage> => {
      try {
        const result = await apiClient.GET("/v1/profile/activity", {
          params: {
            query: {
              limit,
              ...(pageParam === undefined ? {} : { cursor: pageParam })
            }
          }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = ProfileActivityPageSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    getNextPageParam: (lastPage) => lastPage.pageInfo.nextCursor ?? undefined
  });
}
