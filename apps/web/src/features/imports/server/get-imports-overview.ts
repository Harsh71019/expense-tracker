import { ImportsOverviewSchema, type ImportsOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getImportsOverview = cache(async (): Promise<ImportsOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/imports/overview");
    const parsed = ImportsOverviewSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
