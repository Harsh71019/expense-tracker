import {
  SpendingQuotesResponseSchema,
  type Month,
  type SpendingQuotesResponse
} from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getSpendingQuotes = cache(
  async (period?: Month): Promise<SpendingQuotesResponse | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/dashboard/spending-quotes", {
        params: { query: period === undefined ? {} : { period } }
      });
      const parsed = SpendingQuotesResponseSchema.safeParse(result.data);
      if (!parsed.success) {
        debug.api("dashboard spending-quotes response failed validation", parsed.error.flatten());
        return null;
      }
      return parsed.data;
    } catch (error: unknown) {
      debug.api("dashboard spending-quotes request failed", error);
      return null;
    }
  }
);
