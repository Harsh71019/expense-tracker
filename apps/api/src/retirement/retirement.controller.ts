import { Body, Controller, Get, Header, HttpCode, Post, Res } from "@nestjs/common";
import {
  RetirementSimulateRequestSchema,
  type RetirementBaseline,
  type RetirementSimulateResponse
} from "@treasury-ops/shared";
import type { Response } from "express";

import type { AuthenticatedUser } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { RetirementService } from "./retirement.service.js";

@Controller("v1/retirement")
export class RetirementController {
  constructor(private readonly retirement: RetirementService) {}

  @Get("baseline")
  @Header("Cache-Control", "no-store")
  getBaseline(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response?: Response
  ): Promise<RetirementBaseline> {
    response?.setHeader("Cache-Control", "no-store");
    return this.retirement.getBaseline(user.id);
  }

  @Post("simulate")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  simulate(
    @CurrentUser() _user: AuthenticatedUser,
    @Body() body: unknown,
    @Res({ passthrough: true }) response?: Response
  ): RetirementSimulateResponse {
    const input = RetirementSimulateRequestSchema.parse(body);
    response?.setHeader("Cache-Control", "no-store");
    return this.retirement.simulate(input);
  }
}
