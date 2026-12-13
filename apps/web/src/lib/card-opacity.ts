import type { CSSProperties } from "react";

export const CARD_OPACITY_COOKIE_NAME = "treasury-ops-card-opacity";
export const MIN_CARD_OPACITY = 35;
export const MAX_CARD_OPACITY = 100;
export const CARD_OPACITY_STEP = 5;
export const DEFAULT_PREVIEW_CARD_OPACITY = 85;

export interface CardOpacityPresetOption {
  readonly id: string;
  readonly label: string;
  readonly value: number;
}

export const CARD_OPACITY_PRESETS: readonly CardOpacityPresetOption[] = [
  { id: "glass", label: "Glass", value: 45 },
  { id: "frosted", label: "Frosted", value: 65 },
  { id: "balanced", label: "Balanced", value: 80 },
  { id: "solid", label: "Solid", value: 100 }
];

export type CardOpacityPreference = { kind: "default" } | { kind: "custom"; value: number };

export interface CardOpacityActionState {
  status: "idle" | "error" | "success";
  message: string;
  appliedKey: string | null;
}

export const INITIAL_CARD_OPACITY_ACTION_STATE: CardOpacityActionState = {
  status: "idle",
  message: "",
  appliedKey: null
};

export interface CardOpacityStyle extends CSSProperties {
  "--card-opacity": string;
}

export type CardOpacityParseResult =
  { success: true; value: number } | { success: false; message: string };

export function parseCardOpacityInput(input: unknown): CardOpacityParseResult {
  if (typeof input !== "string" && typeof input !== "number") {
    return {
      success: false,
      message: `Enter a transparency value between ${MIN_CARD_OPACITY}% and ${MAX_CARD_OPACITY}%.`
    };
  }

  const text = typeof input === "number" ? String(input) : input.trim();
  if (!/^\d{2,3}$/.test(text)) {
    return {
      success: false,
      message: `Enter a whole number between ${MIN_CARD_OPACITY} and ${MAX_CARD_OPACITY}.`
    };
  }

  const parsed = Number.parseInt(text, 10);
  if (parsed < MIN_CARD_OPACITY || parsed > MAX_CARD_OPACITY) {
    return {
      success: false,
      message: `Opacity must be between ${MIN_CARD_OPACITY}% and ${MAX_CARD_OPACITY}%.`
    };
  }

  return { success: true, value: parsed };
}

export function parseCardOpacityCookie(value: string | undefined): CardOpacityPreference {
  if (value === undefined) {
    return { kind: "default" };
  }
  const parsed = parseCardOpacityInput(value);
  return parsed.success ? { kind: "custom", value: parsed.value } : { kind: "default" };
}

export function serializeCardOpacityPreference(preference: CardOpacityPreference): string | null {
  if (preference.kind === "default") {
    return null;
  }
  return String(preference.value);
}

export function cardOpacityPreferenceKey(preference: CardOpacityPreference): string {
  return serializeCardOpacityPreference(preference) ?? "default";
}

export function cardOpacityDataAttribute(preference: CardOpacityPreference): string | undefined {
  return preference.kind === "custom" ? "custom" : undefined;
}

export function cardOpacityStyle(preference: CardOpacityPreference): CardOpacityStyle | undefined {
  if (preference.kind !== "custom") {
    return undefined;
  }
  return {
    "--card-opacity": `${preference.value}%`
  };
}
