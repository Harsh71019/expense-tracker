import type { NormalizedHex } from "./accent-color";
import { parseColorInput } from "./accent-color";

export const AURORA_COOKIE_NAME = "treasury-ops-aurora";

export type AuroraStops = readonly [NormalizedHex, NormalizedHex, NormalizedHex];

export const DEFAULT_AURORA_STOPS: AuroraStops = ["#2b4cff", "#13d1a0", "#7b4dff"];

export const AURORA_PRESETS = {
  default: "default",
  emerald: "emerald",
  sunset: "sunset",
  cyberpunk: "cyberpunk",
  crimson: "crimson",
  ocean: "ocean"
} as const;

export type AuroraPreset = (typeof AURORA_PRESETS)[keyof typeof AURORA_PRESETS];

export interface AuroraPresetOption {
  readonly id: AuroraPreset;
  readonly label: string;
  readonly stops: AuroraStops;
}

export const AURORA_PRESET_OPTIONS: readonly AuroraPresetOption[] = [
  {
    id: AURORA_PRESETS.default,
    label: "Northern lights",
    stops: DEFAULT_AURORA_STOPS
  },
  {
    id: AURORA_PRESETS.emerald,
    label: "Emerald borealis",
    stops: ["#059669", "#13d1a0", "#0ea5e9"]
  },
  {
    id: AURORA_PRESETS.sunset,
    label: "Solar flare",
    stops: ["#f97316", "#ec4899", "#8b5cf6"]
  },
  {
    id: AURORA_PRESETS.cyberpunk,
    label: "Neon synth",
    stops: ["#06b6d4", "#d946ef", "#6366f1"]
  },
  {
    id: AURORA_PRESETS.crimson,
    label: "Ember sky",
    stops: ["#e11d48", "#f59e0b", "#7c3aed"]
  },
  {
    id: AURORA_PRESETS.ocean,
    label: "Deep ocean",
    stops: ["#1d4ed8", "#06b6d4", "#2dd4bf"]
  }
];

export type AuroraPreference =
  | { kind: "default" }
  | { kind: "preset"; preset: Exclude<AuroraPreset, "default"> }
  | { kind: "custom"; stops: AuroraStops };

export interface AuroraActionState {
  status: "idle" | "error" | "success";
  message: string;
  appliedKey: string | null;
}

export const INITIAL_AURORA_ACTION_STATE: AuroraActionState = {
  status: "idle",
  message: "",
  appliedKey: null
};

export function isAuroraPreset(value: string | undefined): value is AuroraPreset {
  return (
    value === AURORA_PRESETS.default ||
    value === AURORA_PRESETS.emerald ||
    value === AURORA_PRESETS.sunset ||
    value === AURORA_PRESETS.cyberpunk ||
    value === AURORA_PRESETS.crimson ||
    value === AURORA_PRESETS.ocean
  );
}

export function auroraStopsEqual(a: AuroraStops, b: AuroraStops): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

export function resolveAuroraStops(preference: AuroraPreference): AuroraStops {
  if (preference.kind === "custom") {
    return preference.stops;
  }
  if (preference.kind === "preset") {
    const match = AURORA_PRESET_OPTIONS.find((option) => option.id === preference.preset);
    if (match !== undefined) {
      return match.stops;
    }
  }
  return DEFAULT_AURORA_STOPS;
}

export function parseAuroraCookie(value: string | undefined): AuroraPreference {
  if (value === undefined) {
    return { kind: "default" };
  }

  if (value.startsWith("preset:")) {
    const preset = value.slice("preset:".length);
    if (isAuroraPreset(preset) && preset !== AURORA_PRESETS.default) {
      return { kind: "preset", preset };
    }
    return { kind: "default" };
  }

  const customMatch = /^custom:([0-9a-f]{6}),([0-9a-f]{6}),([0-9a-f]{6})$/.exec(value);
  const firstDigits = customMatch?.[1];
  const secondDigits = customMatch?.[2];
  const thirdDigits = customMatch?.[3];
  if (firstDigits !== undefined && secondDigits !== undefined && thirdDigits !== undefined) {
    const first = parseColorInput(`#${firstDigits}`);
    const second = parseColorInput(`#${secondDigits}`);
    const third = parseColorInput(`#${thirdDigits}`);
    if (first.success && second.success && third.success) {
      const stops: AuroraStops = [first.color, second.color, third.color];
      return auroraStopsEqual(stops, DEFAULT_AURORA_STOPS)
        ? { kind: "default" }
        : { kind: "custom", stops };
    }
  }

  return { kind: "default" };
}

export function serializeAuroraPreference(preference: AuroraPreference): string | null {
  if (preference.kind === "default") {
    return null;
  }
  if (preference.kind === "preset") {
    return `preset:${preference.preset}`;
  }
  return `custom:${preference.stops[0].slice(1)},${preference.stops[1].slice(1)},${preference.stops[2].slice(1)}`;
}

export function auroraPreferenceKey(preference: AuroraPreference): string {
  return serializeAuroraPreference(preference) ?? AURORA_PRESETS.default;
}
