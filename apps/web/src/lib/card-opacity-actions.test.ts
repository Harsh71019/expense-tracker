import { beforeEach, describe, expect, it, vi } from "vitest";

import { INITIAL_CARD_OPACITY_ACTION_STATE } from "./card-opacity";
import { applyCardOpacityPreference, resetCardOpacityPreference } from "./card-opacity-actions";

const mocks = vi.hoisted(
  (): { set: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> } => ({
    set: vi.fn(),
    delete: vi.fn()
  })
);

vi.mock("next/headers", () => ({
  cookies: async () => ({ set: mocks.set, delete: mocks.delete })
}));

describe("card opacity actions", () => {
  beforeEach(() => {
    mocks.set.mockReset();
    mocks.delete.mockReset();
  });

  it("stores a validated opacity percentage", async () => {
    const formData = new FormData();
    formData.set("cardOpacity", "65");

    await expect(
      applyCardOpacityPreference(INITIAL_CARD_OPACITY_ACTION_STATE, formData)
    ).resolves.toEqual({
      status: "success",
      message: "Applied 65% card opacity.",
      appliedKey: "65"
    });

    expect(mocks.set).toHaveBeenCalledWith(
      "treasury-ops-card-opacity",
      "65",
      expect.objectContaining({ maxAge: 31_536_000, path: "/", sameSite: "lax" })
    );
  });

  it("rejects out-of-range values without writing cookies", async () => {
    const formData = new FormData();
    formData.set("cardOpacity", "10");

    const result = await applyCardOpacityPreference(INITIAL_CARD_OPACITY_ACTION_STATE, formData);

    expect(result.status).toBe("error");
    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("deletes the cookie on reset", async () => {
    await resetCardOpacityPreference();
    expect(mocks.delete).toHaveBeenCalledWith("treasury-ops-card-opacity");
  });
});
