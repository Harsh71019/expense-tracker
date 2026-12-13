import { CardsOverviewSchema, type CardsOverview, type Month } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getCardsOverview = cache(async (period?: Month): Promise<CardsOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/dashboard/cards-overview", {
      params: { query: period === undefined ? {} : { period } }
    });
    const parsed = CardsOverviewSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("dashboard cards-overview response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("dashboard cards-overview request failed", error);
    return null;
  }
});
