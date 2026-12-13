"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { SalaryPulseSchema, type Month, type SalaryPulse } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError, toNetworkError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useSalaryPulse(
  period: Month | undefined,
  initialData?: SalaryPulse | null
): UseQueryResult<SalaryPulse, Error> {
  const useInitial =
    initialData !== undefined &&
    initialData !== null &&
    (period === undefined || initialData.period === period);

  return useQuery({
    queryKey: qk.salaryPulse(period),
    ...(useInitial ? { initialData } : {}),
    queryFn: async (): Promise<SalaryPulse> => {
      try {
        const result = await apiClient.GET("/v1/dashboard/salary-pulse", {
          params: { query: period === undefined ? {} : { period } }
        });
        if (result.error !== undefined) throw toAppError(result.error, result.response.status);
        const parsed = SalaryPulseSchema.safeParse(result.data);
        if (!parsed.success) throw toAppError(undefined, result.response.status);
        return parsed.data;
      } catch (error: unknown) {
        if (error instanceof Error) throw error;
        throw toNetworkError(error);
      }
    }
  });
}
