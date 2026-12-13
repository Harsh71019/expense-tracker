import { RecentActivityItemSchema, type RecentActivityItem } from "@treasury-ops/shared";
import { cache } from "react";
import { z } from "zod";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

const RecentActivityListSchema = z.array(RecentActivityItemSchema);

export const getRecentActivity = cache(async (limit = 8): Promise<RecentActivityItem[]> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/dashboard/recent-activity", {
      params: { query: { limit } }
    });
    const parsed = RecentActivityListSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("dashboard recent-activity response failed validation", parsed.error.flatten());
      return [];
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("dashboard recent-activity request failed", error);
    return [];
  }
});
