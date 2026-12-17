import { ProfileOverviewSchema, type ProfileOverview } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

export const getProfileOverview = cache(async (): Promise<ProfileOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/profile/overview");
    const parsed = ProfileOverviewSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
