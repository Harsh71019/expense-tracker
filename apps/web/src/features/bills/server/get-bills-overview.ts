import { BillsOverviewSchema, type BillsOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getBillsOverview = cache(async (): Promise<BillsOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/bills/overview");
    const parsed = BillsOverviewSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("bills overview response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("bills overview request failed", error);
    return null;
  }
});
