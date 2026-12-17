import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { EntityNotFoundError } from "../../../src/common/errors/entity-not-found.error.js";
import { UserProfileOverviewRepository } from "../../../src/user-profiles/user-profile-overview.repository.js";
import { UserProfileRepository } from "../../../src/user-profiles/user-profile.repository.js";
import { UserProfileService } from "../../../src/user-profiles/user-profile.service.js";
import { createTestDb, insertTestUser } from "../support/postgres-test-db.js";
import type { TestDb } from "../support/postgres-test-db.js";

describe("UserProfileService", () => {
  let testDb: TestDb;
  let userProfileService: UserProfileService;

  beforeAll(async () => {
    testDb = await createTestDb();
    const repository = new UserProfileRepository(testDb.db);
    const overviewRepository = new UserProfileOverviewRepository(testDb.db);
    userProfileService = new UserProfileService(repository, overviewRepository);
    await insertTestUser(testDb.db, "user-1");
    await insertTestUser(testDb.db, "user-2");
  }, 60_000);

  afterAll(async () => {
    await testDb.teardown();
  });

  it("ensures and retrieves a user profile correctly", async () => {
    const profile = await userProfileService.ensure("user-1", "Harsh");
    expect(profile).toMatchObject({
      userId: "user-1",
      displayName: "Harsh",
      locale: "en-IN",
      timezone: "Asia/Kolkata"
    });

    const retrieved = await userProfileService.get("user-1");
    expect(retrieved).toEqual(profile);
  });

  it("throws EntityNotFoundError if the profile does not exist", async () => {
    await expect(userProfileService.get("non-existent-user")).rejects.toThrow(EntityNotFoundError);
  });

  it("updates the profile and records a tenant-scoped audit activity entry", async () => {
    await userProfileService.ensure("user-1", "Harsh");
    await userProfileService.ensure("user-2", "Other User");

    const updated = await userProfileService.update("user-1", { displayName: "Harsh Patel" });

    expect(updated).toMatchObject({ userId: "user-1", displayName: "Harsh Patel" });
    expect(await userProfileService.get("user-1")).toMatchObject({ displayName: "Harsh Patel" });

    const user1Activity = await userProfileService.listActivity("user-1", { limit: 10 });
    expect(user1Activity.items.some((item) => item.action === "profile.updated")).toBe(true);

    const user2Activity = await userProfileService.listActivity("user-2", { limit: 10 });
    expect(user2Activity.items).toHaveLength(0);
  });

  it("returns workspace overview counts and setup flags scoped to the user", async () => {
    const overview = await userProfileService.getOverview("user-1");
    expect(overview).toEqual({
      accountCount: 0,
      transactionCount: 0,
      activeRecurringCount: 0,
      activeApiKeyCount: 0,
      lastTransactionAt: null,
      setup: {
        hasIncomeProfile: false,
        hasProtectionProfile: false,
        hasEmergencyReserves: false,
        hasApiKeys: false
      }
    });
  });

  it("throws EntityNotFoundError when updating a non-existent profile", async () => {
    await expect(
      userProfileService.update("non-existent-user", { displayName: "Ghost" })
    ).rejects.toThrow(EntityNotFoundError);
  });
});
