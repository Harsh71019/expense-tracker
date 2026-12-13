import { InsightsOverviewSchema, type InsightsOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getInsightsOverview = cache(async (): Promise<InsightsOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/insights/overview");
    const parsed = InsightsOverviewSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
