import {
  AssetsOverviewSchema,
  type AssetsOverview,
  type AssetsOverviewRange
} from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getAssetsOverview = cache(
  async (range: AssetsOverviewRange = "90d"): Promise<AssetsOverview | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/assets/overview", {
        params: { query: { range } }
      });
      const parsed = AssetsOverviewSchema.safeParse(result.data);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
);
