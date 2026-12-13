import {
  TransactionOverviewSchema,
  type TransactionOverview,
  type TransactionOverviewRange
} from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getTransactionOverview = cache(
  async (range: TransactionOverviewRange = "30d"): Promise<TransactionOverview | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/transactions/overview", {
        params: { query: { range } }
      });
      const parsed = TransactionOverviewSchema.safeParse(result.data);
      if (!parsed.success) {
        debug.api("transaction overview response failed validation", parsed.error.flatten());
        return null;
      }
      return parsed.data;
    } catch (error: unknown) {
      debug.api("transaction overview request failed", error);
      return null;
    }
  }
);
