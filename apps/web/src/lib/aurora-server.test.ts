import { describe, expect, it, vi } from "vitest";

import { getStoredAurora } from "./aurora-server";

const mocks = vi.hoisted((): { value: string | undefined } => ({ value: undefined }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (mocks.value === undefined ? undefined : { value: mocks.value })
  })
}));

describe("getStoredAurora", () => {
  it.each([
    [undefined, { kind: "default" }],
    ["preset:sunset", { kind: "preset", preset: "sunset" }],
    ["custom:ff00aa,00ffcc,112233", { kind: "custom", stops: ["#ff00aa", "#00ffcc", "#112233"] }],
    ["custom:<script>", { kind: "default" }]
  ])("returns a safe preference for %s", async (stored, expected) => {
    mocks.value = stored;
    await expect(getStoredAurora()).resolves.toEqual(expected);
  });
});
