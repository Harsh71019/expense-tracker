import { InvestmentPulseSchema, type InvestmentPulse, type Month } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getInvestmentPulse = cache(async (period?: Month): Promise<InvestmentPulse | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/dashboard/investment-pulse", {
      params: { query: period === undefined ? {} : { period } }
    });
    const parsed = InvestmentPulseSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("dashboard investment-pulse response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("dashboard investment-pulse request failed", error);
    return null;
  }
});
