import { CategoriesOverviewSchema, type CategoriesOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getCategoriesOverview = cache(
  async (period?: string): Promise<CategoriesOverview | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/categories/overview", {
        params: { query: period === undefined ? {} : { period } }
      });
      const parsed = CategoriesOverviewSchema.safeParse(result.data);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
);
