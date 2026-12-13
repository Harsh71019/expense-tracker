import {
  AccountsOverviewSchema,
  type AccountsOverview,
  type AccountsOverviewRange
} from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getAccountsOverview = cache(
  async (
    range: AccountsOverviewRange = "30d",
    includeArchived = false
  ): Promise<AccountsOverview | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/accounts/overview", {
        params: {
          query: {
            range,
            includeArchived: includeArchived ? "true" : "false"
          }
        }
      });
      const parsed = AccountsOverviewSchema.safeParse(result.data);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
);
