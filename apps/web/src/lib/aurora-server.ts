import "server-only";

import { cookies } from "next/headers";

import { AURORA_COOKIE_NAME, parseAuroraCookie } from "./aurora";
import type { AuroraPreference } from "./aurora";

export async function getStoredAurora(): Promise<AuroraPreference> {
  const cookieStore = await cookies();
  return parseAuroraCookie(cookieStore.get(AURORA_COOKIE_NAME)?.value);
}
