import { describe, expect, it } from "vitest";

import {
  DEFAULT_AURORA_STOPS,
  auroraPreferenceKey,
  parseAuroraCookie,
  resolveAuroraStops,
  serializeAuroraPreference
} from "./aurora";

describe("aurora preference helpers", () => {
  it("parses valid presets and custom stops", () => {
    expect(parseAuroraCookie(undefined)).toEqual({ kind: "default" });
    expect(parseAuroraCookie("preset:sunset")).toEqual({ kind: "preset", preset: "sunset" });
    expect(parseAuroraCookie("preset:default")).toEqual({ kind: "default" });
    expect(parseAuroraCookie("custom:ff00aa,00ffcc,112233")).toEqual({
      kind: "custom",
      stops: ["#ff00aa", "#00ffcc", "#112233"]
    });
  });

  it("normalizes default stops back to default preference", () => {
    expect(parseAuroraCookie("custom:2b4cff,13d1a0,7b4dff")).toEqual({ kind: "default" });
  });

  it("falls back to default for malformed cookies", () => {
    expect(parseAuroraCookie("")).toEqual({ kind: "default" });
    expect(parseAuroraCookie("preset:unknown")).toEqual({ kind: "default" });
    expect(parseAuroraCookie("custom:ff00aa,00ffcc")).toEqual({ kind: "default" });
    expect(parseAuroraCookie("custom:zzzzzz,00ffcc,112233")).toEqual({ kind: "default" });
  });

  it("serializes and computes stable keys", () => {
    expect(serializeAuroraPreference({ kind: "default" })).toBeNull();
    expect(auroraPreferenceKey({ kind: "default" })).toBe("default");
    expect(serializeAuroraPreference({ kind: "preset", preset: "cyberpunk" })).toBe(
      "preset:cyberpunk"
    );
    expect(
      serializeAuroraPreference({ kind: "custom", stops: ["#ff00aa", "#00ffcc", "#112233"] })
    ).toBe("custom:ff00aa,00ffcc,112233");
  });

  it("resolves stops for default, preset, and custom preferences", () => {
    expect(resolveAuroraStops({ kind: "default" })).toEqual(DEFAULT_AURORA_STOPS);
    expect(resolveAuroraStops({ kind: "preset", preset: "sunset" })).toEqual([
      "#f97316",
      "#ec4899",
      "#8b5cf6"
    ]);
    expect(
      resolveAuroraStops({ kind: "custom", stops: ["#111111", "#222222", "#333333"] })
    ).toEqual(["#111111", "#222222", "#333333"]);
  });
});
