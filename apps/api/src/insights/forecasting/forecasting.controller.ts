import {
  Controller,
  Get,
  Headers,
  HttpCode,
  Optional,
  Post,
  Query,
  ServiceUnavailableException
} from "@nestjs/common";
import {
  CashflowForecastQuerySchema,
  type CashflowForecastOverview,
  type CashflowForecastRecomputeResponse,
  type CashflowForecastSnapshot,
  type InsightsOverview
} from "@treasury-ops/shared";
import { z } from "zod";

import type { AuthenticatedUser } from "../../auth/auth.guard.js";
import { CurrentUser } from "../../auth/current-user.decorator.js";
import { ForecastingService } from "./forecasting.service.js";
import { InsightsOverviewService } from "./insights-overview.service.js";

const IdempotencyKeySchema = z.string().uuid();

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

  @Get("cash-flow-forecast/overview")
  async getForecastOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: unknown
  ): Promise<CashflowForecastOverview> {
    const { days } = CashflowForecastQuerySchema.parse(query);
    return this.forecasting.getOverview(user.id, days);
  }

  @Post("cash-flow-forecast/recompute")
  @HttpCode(202)
  async recomputeForecast(
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string | undefined
  ): Promise<CashflowForecastRecomputeResponse> {
    const requestedAt = new Date();
    await this.forecasting.requestRecompute(user.id, IdempotencyKeySchema.parse(key), requestedAt);
    return { status: "queued", requestedAt };
  }
}
