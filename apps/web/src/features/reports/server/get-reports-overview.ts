import { ReportsOverviewSchema, type ReportsOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getReportsOverview = cache(async (month: string): Promise<ReportsOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/reports/overview", {
      params: { query: { month } }
    });
    const parsed = ReportsOverviewSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
