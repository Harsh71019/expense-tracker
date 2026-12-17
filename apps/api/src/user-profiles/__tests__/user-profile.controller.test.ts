import { describe, expect, it, vi } from "vitest";
import { UserProfileController } from "../user-profile.controller.js";
import type { AuthenticatedUser } from "../../auth/auth.guard.js";
import { EntityNotFoundError } from "../../common/errors/entity-not-found.error.js";

describe("UserProfileController", () => {
  const user: AuthenticatedUser = { id: "user-1" };

  it("calls get on the profiles service and returns user profile", async () => {
    const mockProfile = {
      userId: "user-1",
      displayName: "Harsh",
      locale: "en-IN" as const,
      timezone: "Asia/Kolkata" as const,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const mockService = {
      ensure: vi.fn(),
      get: vi.fn().mockResolvedValue(mockProfile)
    };

    // @ts-expect-error - mock UserProfileService for unit testing
    const controller = new UserProfileController(mockService);
    const result = await controller.get(user);

    expect(result).toEqual(mockProfile);
    expect(mockService.get).toHaveBeenCalledWith("user-1");
  });

  it("preserves the not-found result for a missing profile", async () => {
    const mockService = {
      get: vi.fn().mockRejectedValue(new EntityNotFoundError("User profile"))
    };
    // @ts-expect-error - mock UserProfileService for unit testing
    const controller = new UserProfileController(mockService);

    await expect(controller.get(user)).rejects.toThrow("User profile not found.");
  });

  it("calls update on the profiles service with the parsed body and returns the result", async () => {
    const mockProfile = {
      userId: "user-1",
      displayName: "New Name",
      locale: "en-IN" as const,
      timezone: "Asia/Kolkata" as const,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const mockService = {
      update: vi.fn().mockResolvedValue(mockProfile)
    };

    // @ts-expect-error - mock UserProfileService for unit testing
    const controller = new UserProfileController(mockService);
    const result = await controller.update(user, { displayName: "New Name" });

    expect(result).toEqual(mockProfile);
    expect(mockService.update).toHaveBeenCalledWith("user-1", { displayName: "New Name" });
  });

  it("rejects an invalid update body before reaching the service", async () => {
    const mockService = { update: vi.fn() };
    // @ts-expect-error - mock UserProfileService for unit testing
    const controller = new UserProfileController(mockService);

    await expect(controller.update(user, { displayName: "" })).rejects.toThrow();
    expect(mockService.update).not.toHaveBeenCalled();
  });

  it("propagates the not-found result for an update on a missing profile", async () => {
    const mockService = {
      update: vi.fn().mockRejectedValue(new EntityNotFoundError("User profile"))
    };
    // @ts-expect-error - mock UserProfileService for unit testing
    const controller = new UserProfileController(mockService);

    await expect(controller.update(user, { displayName: "New Name" })).rejects.toThrow(
      "User profile not found."
    );
  });

  it("calls getOverview on the profiles service", async () => {
    const overview = {
      accountCount: 3,
      transactionCount: 42,
      activeRecurringCount: 2,
      activeApiKeyCount: 1,
      lastTransactionAt: new Date("2026-07-11T05:30:00.000Z"),
      setup: {
        hasIncomeProfile: true,
        hasProtectionProfile: false,
        hasEmergencyReserves: true,
        hasApiKeys: true
      }
    };
    const mockService = {
      getOverview: vi.fn().mockResolvedValue(overview)
    };
    // @ts-expect-error - mock UserProfileService for unit testing
    const controller = new UserProfileController(mockService);

    const result = await controller.getOverview(user);
    expect(result).toEqual(overview);
    expect(mockService.getOverview).toHaveBeenCalledWith("user-1");
  });

  it("calls listActivity on the profiles service with parsed query", async () => {
    const page = {
      items: [],
      pageInfo: { nextCursor: null, hasMore: false, limit: 10 }
    };
    const mockService = {
      listActivity: vi.fn().mockResolvedValue(page)
    };
    // @ts-expect-error - mock UserProfileService for unit testing
    const controller = new UserProfileController(mockService);

    const result = await controller.listActivity(user, { limit: "10" });
    expect(result).toEqual(page);
    expect(mockService.listActivity).toHaveBeenCalledWith("user-1", { limit: 10 });
  });
});
