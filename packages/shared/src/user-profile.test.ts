import { describe, expect, it } from "vitest";

import {
  DEFAULT_USER_PROFILE,
  ListProfileActivityQuerySchema,
  ProfileActivityPageSchema,
  ProfileOverviewSchema,
  UserProfileSchema,
  UserProfileUpdateSchema
} from "./user-profile.js";

describe("UserProfileSchema", () => {
  it("accepts the fixed India locale and timezone defaults", () => {
    const now = new Date("2026-07-11T00:00:00.000Z");

    expect(
      UserProfileSchema.parse({
        userId: "user-1",
        displayName: "Harsh",
        ...DEFAULT_USER_PROFILE,
        createdAt: now,
        updatedAt: now
      })
    ).toMatchObject({ userId: "user-1", displayName: "Harsh", ...DEFAULT_USER_PROFILE });
  });

  it("rejects profile updates that change tenancy defaults", () => {
    expect(() => UserProfileUpdateSchema.parse({ timezone: "UTC" })).toThrow();
  });

  it("parses profile overview and activity payloads", () => {
    const overview = ProfileOverviewSchema.parse({
      accountCount: 4,
      transactionCount: 120,
      activeRecurringCount: 6,
      activeApiKeyCount: 2,
      lastTransactionAt: "2026-07-11T05:30:00.000Z",
      setup: {
        hasIncomeProfile: true,
        hasProtectionProfile: false,
        hasEmergencyReserves: true,
        hasApiKeys: true
      }
    });
    expect(overview.accountCount).toBe(4);
    expect(overview.lastTransactionAt).toBeInstanceOf(Date);

    const query = ListProfileActivityQuerySchema.parse({});
    expect(query).toEqual({ limit: 15 });

    const page = ProfileActivityPageSchema.parse({
      items: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          action: "profile.updated",
          entityId: "user-1",
          at: "2026-07-11T05:30:00.000Z",
          meta: { displayName: "Harsh" }
        }
      ],
      pageInfo: {
        nextCursor: null,
        hasMore: false,
        limit: 15
      }
    });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.at).toBeInstanceOf(Date);
  });
});
