import { RecurringOverviewSchema, type RecurringOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getRecurringOverview = cache(async (): Promise<RecurringOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/recurring/overview");
    const parsed = RecurringOverviewSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("recurring overview response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("recurring overview request failed", error);
    return null;
  }
});
