import { CategoryRulesOverviewSchema, type CategoryRulesOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getCategoryRulesOverview = cache(async (): Promise<CategoryRulesOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/category-rules/overview");
    const parsed = CategoryRulesOverviewSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
