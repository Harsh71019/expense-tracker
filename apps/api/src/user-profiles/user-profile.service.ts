import { Injectable } from "@nestjs/common";
import type {
  ListProfileActivityQuery,
  ProfileActivityPage,
  ProfileOverview,
  UserProfile
} from "@treasury-ops/shared";

import { EntityNotFoundError } from "../common/errors/entity-not-found.error.js";
import { UserProfileOverviewRepository } from "./user-profile-overview.repository.js";
import { UserProfileRepository } from "./user-profile.repository.js";

const MAX_CONFIRMED_PROFILE_CACHE = 10_000;

@Injectable()
export class UserProfileService {
  private readonly confirmedUserIds = new Set<string>();

  constructor(
    private readonly profiles: UserProfileRepository,
    private readonly overview: UserProfileOverviewRepository
  ) {}

  async ensure(userId: string, displayName: string): Promise<UserProfile> {
    const profile = await this.profiles.ensure(userId, displayName);
    this.rememberConfirmed(userId);
    return profile;
  }

  /**
   * Fast-path existence check for `AuthGuard`: user profiles are created on
   * signup and never deleted, so memoizing confirmed `userId`s avoids running
   * an `INSERT ... ON CONFLICT DO NOTHING` + `SELECT` on every session request.
   */
  async ensureExists(userId: string, displayName: string): Promise<void> {
    if (this.confirmedUserIds.has(userId)) return;
    await this.profiles.ensure(userId, displayName);
    this.rememberConfirmed(userId);
  }

  private rememberConfirmed(userId: string): void {
    if (this.confirmedUserIds.size >= MAX_CONFIRMED_PROFILE_CACHE) {
      this.confirmedUserIds.clear();
    }
    this.confirmedUserIds.add(userId);
  }

  async get(userId: string): Promise<UserProfile> {
    const profile = await this.profiles.findByUserId(userId);
    if (profile === null) {
      throw new EntityNotFoundError("User profile");
    }

    return profile;
  }

  async update(userId: string, input: unknown): Promise<UserProfile> {
    const profile = await this.profiles.update(userId, input);
    if (profile === null) {
      throw new EntityNotFoundError("User profile");
    }

    return profile;
  }

  async getOverview(userId: string): Promise<ProfileOverview> {
    return this.overview.getOverview(userId);
  }

  async listActivity(
    userId: string,
    query: ListProfileActivityQuery
  ): Promise<ProfileActivityPage> {
    return this.overview.listActivity(userId, query);
  }
}
