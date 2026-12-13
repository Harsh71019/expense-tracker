import { beforeEach, describe, expect, it, vi } from "vitest";

import { INITIAL_AURORA_ACTION_STATE } from "./aurora";
import { applyAuroraPreference, resetAuroraPreference } from "./aurora-actions";

const mocks = vi.hoisted(
  (): { set: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> } => ({
    set: vi.fn(),
    delete: vi.fn()
  })
);

vi.mock("next/headers", () => ({
  cookies: async () => ({ set: mocks.set, delete: mocks.delete })
}));

describe("aurora actions", () => {
  beforeEach(() => {
    mocks.set.mockReset();
    mocks.delete.mockReset();
  });

  it("stores a validated preset", async () => {
    const formData = new FormData();
    formData.set("auroraSelection", "sunset");

    await expect(applyAuroraPreference(INITIAL_AURORA_ACTION_STATE, formData)).resolves.toEqual({
      status: "success",
      message: "Applied aurora preset.",
      appliedKey: "preset:sunset"
    });

    expect(mocks.set).toHaveBeenCalledWith(
      "treasury-ops-aurora",
      "preset:sunset",
      expect.objectContaining({ maxAge: 31_536_000, path: "/", sameSite: "lax" })
    );
  });

  it("rejects an invalid preset boundary value", async () => {
    const formData = new FormData();
    formData.set("auroraSelection", "evil; path=/");

    await expect(applyAuroraPreference(INITIAL_AURORA_ACTION_STATE, formData)).resolves.toEqual({
      status: "error",
      message: "Choose a valid aurora palette.",
      appliedKey: null
    });

    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("normalizes and stores custom 3-stop colors", async () => {
    const formData = new FormData();
    formData.set("auroraSelection", "custom");
    formData.set("auroraStop0", "rgb(255, 0, 170)");
    formData.set("auroraStop1", "#0fc");
    formData.set("auroraStop2", "#112233");

    await expect(applyAuroraPreference(INITIAL_AURORA_ACTION_STATE, formData)).resolves.toEqual({
      status: "success",
      message: "Applied custom aurora colors.",
      appliedKey: "custom:ff00aa,00ffcc,112233"
    });

    expect(mocks.set).toHaveBeenCalledWith(
      "treasury-ops-aurora",
      "custom:ff00aa,00ffcc,112233",
      expect.objectContaining({ maxAge: 31_536_000, path: "/", sameSite: "lax" })
    );
  });

  it("rejects malformed custom stops without changing the cookie", async () => {
    const formData = new FormData();
    formData.set("auroraSelection", "custom");
    formData.set("auroraStop0", "#ff00aa");
    formData.set("auroraStop1", "not-a-color");
    formData.set("auroraStop2", "#112233");

    const result = await applyAuroraPreference(INITIAL_AURORA_ACTION_STATE, formData);

    expect(result.status).toBe("error");
    expect(result.message).toMatch(/Stop 2:/);
    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("treats the default stops as default instead of custom", async () => {
    const formData = new FormData();
    formData.set("auroraSelection", "custom");
    formData.set("auroraStop0", "#2b4cff");
    formData.set("auroraStop1", "#13d1a0");
    formData.set("auroraStop2", "#7b4dff");

    await expect(applyAuroraPreference(INITIAL_AURORA_ACTION_STATE, formData)).resolves.toEqual({
      status: "success",
      message: "Applied Northern lights default.",
      appliedKey: "default"
    });
    expect(mocks.delete).toHaveBeenCalledWith("treasury-ops-aurora");
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("deletes the cookie for default selection and reset action", async () => {
    const formData = new FormData();
    formData.set("auroraSelection", "default");

    await applyAuroraPreference(INITIAL_AURORA_ACTION_STATE, formData);
    await resetAuroraPreference();

    expect(mocks.delete).toHaveBeenCalledTimes(2);
    expect(mocks.delete).toHaveBeenCalledWith("treasury-ops-aurora");
  });
});
