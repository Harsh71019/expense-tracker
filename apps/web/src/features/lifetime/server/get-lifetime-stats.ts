import { LifetimeStatsSchema, type LifetimeStats } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getLifetimeStats = cache(async (): Promise<LifetimeStats | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/dashboard/lifetime-stats");
    const parsed = LifetimeStatsSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("dashboard lifetime-stats response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("dashboard lifetime-stats request failed", error);
    return null;
  }
});
