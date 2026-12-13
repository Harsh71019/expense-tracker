"use server";

import { cookies } from "next/headers";

import { parseColorInput } from "./accent-color";
import {
  AURORA_COOKIE_NAME,
  AURORA_PRESETS,
  DEFAULT_AURORA_STOPS,
  auroraPreferenceKey,
  auroraStopsEqual,
  isAuroraPreset,
  serializeAuroraPreference
} from "./aurora";
import type { AuroraActionState, AuroraPreference, AuroraStops } from "./aurora";

const COOKIE_OPTIONS = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax"
} as const;

async function persistAurora(preference: AuroraPreference): Promise<void> {
  const cookieStore = await cookies();
  const serialized = serializeAuroraPreference(preference);
  if (serialized === null) {
    cookieStore.delete(AURORA_COOKIE_NAME);
    return;
  }
  cookieStore.set(AURORA_COOKIE_NAME, serialized, COOKIE_OPTIONS);
}

export async function resetAuroraPreference(): Promise<void> {
  await persistAurora({ kind: "default" });
}

export async function applyAuroraPreference(
  _previousState: AuroraActionState,
  formData: FormData
): Promise<AuroraActionState> {
  const selection = formData.get("auroraSelection");
  if (typeof selection !== "string") {
    return { status: "error", message: "Choose an aurora palette.", appliedKey: null };
  }

  if (isAuroraPreset(selection)) {
    const preference: AuroraPreference =
      selection === AURORA_PRESETS.default
        ? { kind: "default" }
        : { kind: "preset", preset: selection };
    await persistAurora(preference);
    return {
      status: "success",
      message:
        selection === AURORA_PRESETS.default
          ? "Applied Northern lights default."
          : "Applied aurora preset.",
      appliedKey: auroraPreferenceKey(preference)
    };
  }

  if (selection !== "custom") {
    return { status: "error", message: "Choose a valid aurora palette.", appliedKey: null };
  }

  const first = parseColorInput(formData.get("auroraStop0"));
  if (!first.success) {
    return { status: "error", message: `Stop 1: ${first.message}`, appliedKey: null };
  }
  const second = parseColorInput(formData.get("auroraStop1"));
  if (!second.success) {
    return { status: "error", message: `Stop 2: ${second.message}`, appliedKey: null };
  }
  const third = parseColorInput(formData.get("auroraStop2"));
  if (!third.success) {
    return { status: "error", message: `Stop 3: ${third.message}`, appliedKey: null };
  }

  const stops: AuroraStops = [first.color, second.color, third.color];
  if (auroraStopsEqual(stops, DEFAULT_AURORA_STOPS)) {
    const preference: AuroraPreference = { kind: "default" };
    await persistAurora(preference);
    return {
      status: "success",
      message: "Applied Northern lights default.",
      appliedKey: auroraPreferenceKey(preference)
    };
  }

  const preference: AuroraPreference = { kind: "custom", stops };
  await persistAurora(preference);
  return {
    status: "success",
    message: "Applied custom aurora colors.",
    appliedKey: auroraPreferenceKey(preference)
  };
}
