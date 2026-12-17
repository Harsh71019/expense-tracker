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

@Injectable()
export class UserProfileService {
  constructor(
    private readonly profiles: UserProfileRepository,
    private readonly overview: UserProfileOverviewRepository
  ) {}

  async ensure(userId: string, displayName: string): Promise<UserProfile> {
    return this.profiles.ensure(userId, displayName);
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
