"use client";

import { keepPreviousData, useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  RetirementBaselineSchema,
  RetirementSimulateResponseSchema,
  type RetirementBaseline,
  type RetirementSimulateRequest,
  type RetirementSimulateResponse
} from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useRetirementBaseline(
  initialData?: RetirementBaseline | null
): UseQueryResult<RetirementBaseline, Error> {
  return useQuery({
    queryKey: qk.retirementBaseline(),
    ...(initialData !== undefined && initialData !== null ? { initialData } : {}),
    queryFn: async (): Promise<RetirementBaseline> => {
      try {
        const result = await apiClient.GET("/v1/retirement/baseline");
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = RetirementBaselineSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}

export function useRetirementSimulation(
  input: RetirementSimulateRequest,
  initialData?: RetirementSimulateResponse | null
): UseQueryResult<RetirementSimulateResponse, Error> {
  const matchesInitial =
    initialData !== undefined &&
    initialData !== null &&
    JSON.stringify(initialData.input) === JSON.stringify(input);

  return useQuery({
    queryKey: qk.retirementSimulate(input),
    ...(matchesInitial ? { initialData } : {}),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<RetirementSimulateResponse> => {
      try {
        const { customMilestones, ...rest } = input;
        const body = customMilestones === undefined ? rest : { ...rest, customMilestones };
        const result = await apiClient.POST("/v1/retirement/simulate", { body });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = RetirementSimulateResponseSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
