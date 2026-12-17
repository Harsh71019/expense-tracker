import { describe, expect, it, vi } from "vitest";

import { UserProfileService } from "../user-profile.service.js";
import { EntityNotFoundError } from "../../common/errors/entity-not-found.error.js";

describe("UserProfileService", () => {
  const mockProfile = {
    userId: "user-1",
    displayName: "Harsh",
    locale: "en-IN" as const,
    timezone: "Asia/Kolkata" as const,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  describe("get", () => {
    it("returns the profile when found", async () => {
      const mockRepository = { findByUserId: vi.fn().mockResolvedValue(mockProfile) };
      const mockOverview = {};
      // @ts-expect-error - mock repositories for unit testing
      const service = new UserProfileService(mockRepository, mockOverview);

      const result = await service.get("user-1");

      expect(result).toEqual(mockProfile);
      expect(mockRepository.findByUserId).toHaveBeenCalledWith("user-1");
    });

    it("throws EntityNotFoundError when the profile is missing", async () => {
      const mockRepository = { findByUserId: vi.fn().mockResolvedValue(null) };
      const mockOverview = {};
      // @ts-expect-error - mock repositories for unit testing
      const service = new UserProfileService(mockRepository, mockOverview);

      await expect(service.get("user-1")).rejects.toThrow(EntityNotFoundError);
    });
  });

  describe("update", () => {
    it("returns the updated profile", async () => {
      const updated = { ...mockProfile, displayName: "New Name" };
      const mockRepository = { update: vi.fn().mockResolvedValue(updated) };
      const mockOverview = {};
      // @ts-expect-error - mock repositories for unit testing
      const service = new UserProfileService(mockRepository, mockOverview);

      const result = await service.update("user-1", { displayName: "New Name" });

      expect(result).toEqual(updated);
      expect(mockRepository.update).toHaveBeenCalledWith("user-1", { displayName: "New Name" });
    });

    it("throws EntityNotFoundError when no profile matched the update", async () => {
      const mockRepository = { update: vi.fn().mockResolvedValue(null) };
      const mockOverview = {};
      // @ts-expect-error - mock repositories for unit testing
      const service = new UserProfileService(mockRepository, mockOverview);

      await expect(service.update("user-1", { displayName: "New Name" })).rejects.toThrow(
        EntityNotFoundError
      );
    });
  });

  describe("getOverview and listActivity", () => {
    it("delegates overview and activity reads to the overview repository", async () => {
      const overview = {
        accountCount: 2,
        transactionCount: 15,
        activeRecurringCount: 1,
        activeApiKeyCount: 0,
        lastTransactionAt: null,
        setup: {
          hasIncomeProfile: false,
          hasProtectionProfile: false,
          hasEmergencyReserves: false,
          hasApiKeys: false
        }
      };
      const page = {
        items: [],
        pageInfo: { nextCursor: null, hasMore: false, limit: 15 }
      };
      const mockRepository = {};
      const mockOverview = {
        getOverview: vi.fn().mockResolvedValue(overview),
        listActivity: vi.fn().mockResolvedValue(page)
      };
      // @ts-expect-error - mock repositories for unit testing
      const service = new UserProfileService(mockRepository, mockOverview);

      expect(await service.getOverview("user-1")).toEqual(overview);
      expect(await service.listActivity("user-1", { limit: 15 })).toEqual(page);
      expect(mockOverview.getOverview).toHaveBeenCalledWith("user-1");
      expect(mockOverview.listActivity).toHaveBeenCalledWith("user-1", { limit: 15 });
    });
  });
});
