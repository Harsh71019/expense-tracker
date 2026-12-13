import { BudgetsOverviewResponseSchema, type BudgetsOverviewResponse } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getBudgetsOverview = cache(
  async (period?: string, includeArchived = false): Promise<BudgetsOverviewResponse | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/budgets/overview", {
        params: {
          query: {
            ...(period === undefined ? {} : { period }),
            includeArchived: includeArchived ? "true" : "false"
          }
        }
      });
      const parsed = BudgetsOverviewResponseSchema.safeParse(result.data);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
);
