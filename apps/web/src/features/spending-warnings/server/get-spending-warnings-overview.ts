import {
  SpendingWarningsOverviewSchema,
  type SpendingWarningsOverview
} from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getSpendingWarningsOverview = cache(
  async (): Promise<SpendingWarningsOverview | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/spending-warnings/overview");
      const parsed = SpendingWarningsOverviewSchema.safeParse(result.data);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
);
