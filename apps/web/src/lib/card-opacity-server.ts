import "server-only";

import { cookies } from "next/headers";

import { CARD_OPACITY_COOKIE_NAME, parseCardOpacityCookie } from "./card-opacity";
import type { CardOpacityPreference } from "./card-opacity";

export async function getStoredCardOpacity(): Promise<CardOpacityPreference> {
  const cookieStore = await cookies();
  return parseCardOpacityCookie(cookieStore.get(CARD_OPACITY_COOKIE_NAME)?.value);
}
