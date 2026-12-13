import { describe, expect, it } from "vitest";

import {
  cardOpacityDataAttribute,
  cardOpacityPreferenceKey,
  cardOpacityStyle,
  parseCardOpacityCookie,
  parseCardOpacityInput,
  serializeCardOpacityPreference
} from "./card-opacity";

describe("card opacity helpers", () => {
  it("parses valid opacity inputs and rejects out-of-range or malformed values", () => {
    expect(parseCardOpacityInput("65")).toEqual({ success: true, value: 65 });
    expect(parseCardOpacityInput(100)).toEqual({ success: true, value: 100 });
    expect(parseCardOpacityInput("35")).toEqual({ success: true, value: 35 });

    expect(parseCardOpacityInput("20").success).toBe(false);
    expect(parseCardOpacityInput("105").success).toBe(false);
    expect(parseCardOpacityInput("65%").success).toBe(false);
    expect(parseCardOpacityInput(null).success).toBe(false);
  });

  it("parses and serializes cookies safely", () => {
    expect(parseCardOpacityCookie(undefined)).toEqual({ kind: "default" });
    expect(parseCardOpacityCookie("65")).toEqual({ kind: "custom", value: 65 });
    expect(parseCardOpacityCookie("10")).toEqual({ kind: "default" });
    expect(parseCardOpacityCookie("evil")).toEqual({ kind: "default" });

    expect(serializeCardOpacityPreference({ kind: "default" })).toBeNull();
    expect(serializeCardOpacityPreference({ kind: "custom", value: 70 })).toBe("70");
    expect(cardOpacityPreferenceKey({ kind: "default" })).toBe("default");
    expect(cardOpacityPreferenceKey({ kind: "custom", value: 70 })).toBe("70");
  });

  it("produces data attribute and CSS custom property for custom opacity", () => {
    expect(cardOpacityDataAttribute({ kind: "default" })).toBeUndefined();
    expect(cardOpacityStyle({ kind: "default" })).toBeUndefined();

    expect(cardOpacityDataAttribute({ kind: "custom", value: 60 })).toBe("custom");
    expect(cardOpacityStyle({ kind: "custom", value: 60 })).toEqual({ "--card-opacity": "60%" });
  });
});
