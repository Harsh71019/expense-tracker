import { describe, expect, it, vi } from "vitest";

import { getStoredCardOpacity } from "./card-opacity-server";

const mocks = vi.hoisted((): { value: string | undefined } => ({ value: undefined }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (mocks.value === undefined ? undefined : { value: mocks.value })
  })
}));

describe("getStoredCardOpacity", () => {
  it.each([
    [undefined, { kind: "default" }],
    ["65", { kind: "custom", value: 65 }],
    ["10", { kind: "default" }],
    ["<script>", { kind: "default" }]
  ])("returns a safe preference for %s", async (stored, expected) => {
    mocks.value = stored;
    await expect(getStoredCardOpacity()).resolves.toEqual(expected);
  });
});
