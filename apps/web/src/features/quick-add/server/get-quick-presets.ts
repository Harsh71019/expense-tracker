import { QuickPresetsResponseSchema, type QuickPresetsResponse } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getQuickPresets = cache(async (): Promise<QuickPresetsResponse | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/transactions/quick-presets");
    const parsed = QuickPresetsResponseSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
