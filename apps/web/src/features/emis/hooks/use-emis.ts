"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  EmiOverviewSchema,
  EmiPlanDetailSchema,
  EmiPlanPageSchema,
  EmiSummarySchema,
  type EmiOverview,
  type EmiPlanDetail,
  type EmiPlanPage,
  type EmiSummary,
  type ListEmiPlansQuery
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useEmiPlans(
  query: Partial<ListEmiPlansQuery>,
  initialData?: EmiPlanPage
): UseQueryResult<EmiPlanPage, Error> {
  return useQuery({
    queryKey: qk.emiList(query),
    queryFn: async (): Promise<EmiPlanPage> => {
      try {
        const result = await apiClient.GET("/v1/emis", {
          params: {
            query: {
              limit: query.limit ?? 50,
              ...(query.accountId === undefined ? {} : { accountId: query.accountId }),
              ...(query.status === undefined ? {} : { status: query.status }),
              ...(query.cursor === undefined ? {} : { cursor: query.cursor })
            }
          }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiPlanPageSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    ...(initialData === undefined ? {} : { initialData })
  });
}

export function useEmiOverview(
  initialData?: EmiOverview | null
): UseQueryResult<EmiOverview, Error> {
  return useQuery({
    queryKey: qk.emiOverview(),
    queryFn: async (): Promise<EmiOverview> => {
      try {
        const result = await apiClient.GET("/v1/emis/overview");
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiOverviewSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    ...(initialData === undefined || initialData === null ? {} : { initialData })
  });
}

export function useEmiSummary(initialData?: EmiSummary): UseQueryResult<EmiSummary, Error> {
  return useQuery({
    queryKey: qk.emiSummary(),
    queryFn: async (): Promise<EmiSummary> => {
      try {
        const result = await apiClient.GET("/v1/emis/summary");
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiSummarySchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    ...(initialData === undefined ? {} : { initialData })
  });
}

export function useEmiPlanDetail(
  emiId: string,
  initialData?: EmiPlanDetail
): UseQueryResult<EmiPlanDetail, Error> {
  return useQuery({
    queryKey: qk.emiDetail(emiId),
    queryFn: async (): Promise<EmiPlanDetail> => {
      try {
        const result = await apiClient.GET("/v1/emis/{emiId}", {
          params: { path: { emiId } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = EmiPlanDetailSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    },
    ...(initialData === undefined ? {} : { initialData })
  });
}
