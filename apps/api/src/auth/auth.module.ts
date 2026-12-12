import { Global, Module } from "@nestjs/common";

import { AuthGuard } from "./auth.guard.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { UserProfilesModule } from "../user-profiles/user-profiles.module.js";

@Global()
@Module({
  imports: [UserProfilesModule],
  controllers: [AuthController],
  // APP_GUARD registration lives in AppModule so AuthGuard is guaranteed to run
  // before ThrottlerGuard (populating request.authUser for per-user rate limiting).
  providers: [AuthService, AuthGuard],
  exports: [AuthService, AuthGuard]
})
export class AuthModule {}
