import {
  TransfersOverviewSchema,
  type TransfersOverview,
  type TransfersOverviewRange
} from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getTransfersOverview = cache(
  async (range: TransfersOverviewRange = "30d"): Promise<TransfersOverview | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/transfers/overview", {
        params: { query: { range } }
      });
      const parsed = TransfersOverviewSchema.safeParse(result.data);
      if (!parsed.success) {
        debug.api("transfers overview response failed validation", parsed.error.flatten());
        return null;
      }
      return parsed.data;
    } catch (error: unknown) {
      debug.api("transfers overview request failed", error);
      return null;
    }
  }
);
