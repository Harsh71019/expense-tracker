import { Body, Controller, Get, Patch, Query } from "@nestjs/common";
import {
  ListProfileActivityQuerySchema,
  UserProfileUpdateSchema,
  type ProfileActivityPage,
  type ProfileOverview,
  type UserProfile
} from "@treasury-ops/shared";

import type { AuthenticatedUser } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { UserProfileService } from "./user-profile.service.js";

@Controller("v1/profile")
export class UserProfileController {
  constructor(private readonly profiles: UserProfileService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<UserProfile> {
    return this.profiles.get(user.id);
  }

  @Patch()
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown
  ): Promise<UserProfile> {
    return this.profiles.update(user.id, UserProfileUpdateSchema.parse(body));
  }

  @Get("overview")
  getOverview(@CurrentUser() user: AuthenticatedUser): Promise<ProfileOverview> {
    return this.profiles.getOverview(user.id);
  }

  @Get("activity")
  listActivity(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: unknown
  ): Promise<ProfileActivityPage> {
    return this.profiles.listActivity(user.id, ListProfileActivityQuerySchema.parse(query));
  }
}
