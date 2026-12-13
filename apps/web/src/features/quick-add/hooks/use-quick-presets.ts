"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { QuickPresetsResponseSchema, type QuickPresetsResponse } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { qk } from "@/lib/query/keys";

export function useQuickPresets(
  initialData?: QuickPresetsResponse | null
): UseQueryResult<QuickPresetsResponse, Error> {
  return useQuery({
    queryKey: qk.transactionQuickPresets(),
    ...(initialData != null ? { initialData } : {}),
    queryFn: async (): Promise<QuickPresetsResponse> => {
      const result = await apiClient.GET("/v1/transactions/quick-presets");
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = QuickPresetsResponseSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
