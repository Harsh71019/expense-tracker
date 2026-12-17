import { Module } from "@nestjs/common";

import { UserProfileOverviewRepository } from "./user-profile-overview.repository.js";
import { UserProfileController } from "./user-profile.controller.js";
import { UserProfileRepository } from "./user-profile.repository.js";
import { UserProfileService } from "./user-profile.service.js";

@Module({
  controllers: [UserProfileController],
  providers: [UserProfileRepository, UserProfileOverviewRepository, UserProfileService],
  exports: [UserProfileRepository, UserProfileOverviewRepository, UserProfileService]
})
export class UserProfilesModule {}
