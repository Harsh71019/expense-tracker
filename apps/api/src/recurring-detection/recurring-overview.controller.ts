import { Controller, Get } from "@nestjs/common";
import type { RecurringOverview } from "@treasury-ops/shared";

import type { AuthenticatedUser } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { RecurringOverviewService } from "./recurring-overview.service.js";

@Controller("v1/recurring")
export class RecurringOverviewController {
  constructor(private readonly overview: RecurringOverviewService) {}

  @Get("overview")
  getOverview(@CurrentUser() user: AuthenticatedUser): Promise<RecurringOverview> {
    return this.overview.getOverview(user.id);
  }
}
