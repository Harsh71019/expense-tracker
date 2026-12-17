import { ProfileActivityPageSchema, type ProfileActivityPage } from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

import { PROFILE_ACTIVITY_PAGE_SIZE } from "../model/formatters";

export const getProfileActivity = cache(async (): Promise<ProfileActivityPage | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/profile/activity", {
      params: { query: { limit: PROFILE_ACTIVITY_PAGE_SIZE } }
    });
    const parsed = ProfileActivityPageSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
