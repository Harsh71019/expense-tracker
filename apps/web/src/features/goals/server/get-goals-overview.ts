import { GoalsOverviewSchema, type GoalsOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getGoalsOverview = cache(async (): Promise<GoalsOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/goals/overview");
    const parsed = GoalsOverviewSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
