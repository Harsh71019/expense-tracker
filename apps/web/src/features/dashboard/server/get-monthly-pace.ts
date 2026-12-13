import { MonthlyPaceSchema, type Month, type MonthlyPace } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getMonthlyPace = cache(async (period?: Month): Promise<MonthlyPace | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/dashboard/monthly-pace", {
      params: { query: period === undefined ? {} : { period } }
    });
    const parsed = MonthlyPaceSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("dashboard monthly-pace response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("dashboard monthly-pace request failed", error);
    return null;
  }
});
