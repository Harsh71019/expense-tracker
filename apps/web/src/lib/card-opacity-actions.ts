"use server";

import { cookies } from "next/headers";

import {
  CARD_OPACITY_COOKIE_NAME,
  cardOpacityPreferenceKey,
  parseCardOpacityInput,
  serializeCardOpacityPreference
} from "./card-opacity";
import type { CardOpacityActionState, CardOpacityPreference } from "./card-opacity";

const COOKIE_OPTIONS = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax"
} as const;

async function persistCardOpacity(preference: CardOpacityPreference): Promise<void> {
  const cookieStore = await cookies();
  const serialized = serializeCardOpacityPreference(preference);
  if (serialized === null) {
    cookieStore.delete(CARD_OPACITY_COOKIE_NAME);
    return;
  }
  cookieStore.set(CARD_OPACITY_COOKIE_NAME, serialized, COOKIE_OPTIONS);
}

export async function resetCardOpacityPreference(): Promise<void> {
  await persistCardOpacity({ kind: "default" });
}

export async function applyCardOpacityPreference(
  _previousState: CardOpacityActionState,
  formData: FormData
): Promise<CardOpacityActionState> {
  const parsed = parseCardOpacityInput(formData.get("cardOpacity"));
  if (!parsed.success) {
    return { status: "error", message: parsed.message, appliedKey: null };
  }

  const preference: CardOpacityPreference = { kind: "custom", value: parsed.value };
  await persistCardOpacity(preference);
  return {
    status: "success",
    message: `Applied ${parsed.value}% card opacity.`,
    appliedKey: cardOpacityPreferenceKey(preference)
  };
}
