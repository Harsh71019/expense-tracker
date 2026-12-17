import { Inject, Injectable } from "@nestjs/common";
import {
  DEFAULT_USER_PROFILE,
  UserProfileSchema,
  UserProfileUpdateSchema,
  type UserProfile
} from "@treasury-ops/shared";
import { eq } from "drizzle-orm";

import { user } from "../common/db/auth-schema.js";
import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import { withTxn } from "../common/db/db-txn.js";
import { auditLog, userProfiles } from "../common/db/schema/index.js";

@Injectable()
export class UserProfileRepository {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb) {}

  async findByUserId(userId: string): Promise<UserProfile | null> {
    const [row] = await this.db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
    return row === undefined ? null : UserProfileSchema.parse(row);
  }

  async create(userId: string, displayName: string): Promise<UserProfile> {
    const now = new Date();
    const [row] = await this.db
      .insert(userProfiles)
      .values({ userId, displayName, ...DEFAULT_USER_PROFILE, createdAt: now, updatedAt: now })
      .returning();
    return UserProfileSchema.parse(row);
  }

  async ensure(userId: string, displayName: string): Promise<UserProfile> {
    const now = new Date();
    await this.db
      .insert(userProfiles)
      .values({ userId, displayName, ...DEFAULT_USER_PROFILE, createdAt: now, updatedAt: now })
      .onConflictDoNothing({ target: userProfiles.userId });

    const savedProfile = await this.findByUserId(userId);
    if (savedProfile === null) {
      throw new Error("User profile was not persisted");
    }
    return savedProfile;
  }

  async update(userId: string, input: unknown): Promise<UserProfile | null> {
    const update = UserProfileUpdateSchema.parse(input);
    return withTxn(this.db, async (tx) => {
      const now = new Date();
      const [row] = await tx
        .update(userProfiles)
        .set({ ...update, updatedAt: now })
        .where(eq(userProfiles.userId, userId))
        .returning();
      if (row === undefined) {
        return null;
      }

      await tx
        .update(user)
        .set({ name: update.displayName, updatedAt: now })
        .where(eq(user.id, userId));
      await tx.insert(auditLog).values({
        userId,
        action: "profile.updated",
        entityId: userId,
        meta: { displayName: update.displayName },
        at: now
      });

      return UserProfileSchema.parse(row);
    });
  }
}
