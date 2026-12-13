import { Controller, Get, Optional, Query, ServiceUnavailableException } from "@nestjs/common";
import {
  CashflowForecastQuerySchema,
  type CashflowForecastSnapshot,
  type InsightsOverview
} from "@treasury-ops/shared";

import type { AuthenticatedUser } from "../../auth/auth.guard.js";
import { CurrentUser } from "../../auth/current-user.decorator.js";
import { ForecastingService } from "./forecasting.service.js";
import { InsightsOverviewService } from "./insights-overview.service.js";

@Controller("v1/insights")
export class ForecastingController {
  constructor(
    private readonly forecasting: ForecastingService,
    @Optional() private readonly overviewService?: InsightsOverviewService
  ) {}

  @Get("overview")
  async getOverview(@CurrentUser() user: AuthenticatedUser): Promise<InsightsOverview> {
    if (this.overviewService === undefined) {
      throw new ServiceUnavailableException("Insights overview service is unavailable.");
    }
    return this.overviewService.getOverview(user.id);
  }
  @Get("cash-flow-forecast")
  async getForecast(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: unknown
  ): Promise<CashflowForecastSnapshot | null> {
    const { days } = CashflowForecastQuerySchema.parse(query);
    return this.forecasting.getLatest(user.id, days);
  }
}
