import { SalaryPulseSchema, type Month, type SalaryPulse } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getSalaryPulse = cache(async (period?: Month): Promise<SalaryPulse | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/dashboard/salary-pulse", {
      params: { query: period === undefined ? {} : { period } }
    });
    const parsed = SalaryPulseSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("dashboard salary-pulse response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("dashboard salary-pulse request failed", error);
    return null;
  }
});
