import {
  CashflowForecastOverviewSchema,
  type CashflowForecastHorizon,
  type CashflowForecastOverview
} from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

/**
 * SSR seed for the cash-flow workspace. Fails soft (null) so the client query
 * can retry and render its own error state instead of blanking the route.
 */
export const getCashflowOverview = cache(
  async (days: CashflowForecastHorizon): Promise<CashflowForecastOverview | null> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/insights/cash-flow-forecast/overview", {
        params: { query: { days } }
      });
      if (result.error !== undefined) return null;
      const parsed = CashflowForecastOverviewSchema.safeParse(result.data);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
);
