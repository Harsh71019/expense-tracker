import { RetirementBaselineSchema, type RetirementBaseline } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export const getRetirementBaseline = cache(async (): Promise<RetirementBaseline | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/retirement/baseline");
    const parsed = RetirementBaselineSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("retirement baseline response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("retirement baseline request failed", error);
    return null;
  }
});
