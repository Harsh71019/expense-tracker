"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { ExportPreviewSchema, type ExportCsvQuery, type ExportPreview } from "@treasury-ops/shared";

import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";

export function useExportPreview(
  query: ExportCsvQuery,
  enabled = true
): UseQueryResult<ExportPreview, Error> {
  return useQuery({
    queryKey: ["export-preview", query] as const,
    enabled,
    queryFn: async (): Promise<ExportPreview> => {
      const serializedQuery = {
        ...(query.from === undefined ? {} : { from: query.from.toISOString() }),
        ...(query.to === undefined ? {} : { to: query.to.toISOString() })
      };
      const result = await apiClient.GET("/v1/export/preview", {
        params: { query: serializedQuery }
      });
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = ExportPreviewSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);
      return parsed.data;
    }
  });
}
