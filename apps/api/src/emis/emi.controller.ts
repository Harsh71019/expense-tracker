import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Res
} from "@nestjs/common";
import {
  CreateEmiInstallmentSchema,
  CreateEmiPlanSchema,
  EmiInstallmentIdSchema,
  EmiPlanIdSchema,
  ListEmiPlansQuerySchema,
  UpdateEmiInstallmentSchema,
  UpdateEmiPlanSchema,
  type EmiInstallmentMutationResult,
  type EmiOverview,
  type EmiPlan,
  type EmiPlanDetail,
  type EmiPlanPage,
  type EmiSummary
} from "@treasury-ops/shared";
import type { Response } from "express";
import { z } from "zod";

import type { AuthenticatedUser } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { EmiMutationService } from "./emi-mutation.service.js";
import { EmiService } from "./emi.service.js";

const IdempotencyKeySchema = z.string().uuid();

@Controller("v1/emis")
export class EmiController {
  constructor(
    private readonly emis: EmiService,
    private readonly mutations: EmiMutationService
  ) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: unknown): Promise<EmiPlanPage> {
    return this.emis.list(user.id, ListEmiPlansQuerySchema.parse(query));
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
    @Headers("idempotency-key") key: string | undefined,
    @Res({ passthrough: true }) response: Response
  ): Promise<EmiPlan> {
    const result = await this.mutations.create(
      user.id,
      CreateEmiPlanSchema.parse(body),
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed) {
      response.status(200).setHeader("Idempotency-Replayed", "true");
    } else {
      response.setHeader("Location", `/api/v1/emis/${result.result.id}`);
    }
    return result.result;
  }

  // Registered before :emiId so fixed segments are not matched as a UUID param.
  @Get("overview")
  @Header("Cache-Control", "no-store")
  getOverview(@CurrentUser() user: AuthenticatedUser): Promise<EmiOverview> {
    return this.emis.getOverview(user.id);
  }

  @Get("summary")
  @Header("Cache-Control", "no-store")
  getSummary(@CurrentUser() user: AuthenticatedUser): Promise<EmiSummary> {
    return this.emis.getSummary(user.id);
  }

  @Get(":emiId")
  @Header("Cache-Control", "no-store")
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param("emiId") emiId: string
  ): Promise<EmiPlanDetail> {
    return this.emis.get(user.id, EmiPlanIdSchema.parse(emiId));
  }

  @Patch(":emiId")
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("emiId") emiId: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key: string | undefined,
    @Res({ passthrough: true }) response: Response
  ): Promise<EmiPlan> {
    const result = await this.mutations.update(
      user.id,
      EmiPlanIdSchema.parse(emiId),
      UpdateEmiPlanSchema.parse(body),
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed) response.setHeader("Idempotency-Replayed", "true");
    return result.result;
  }

  @Post(":emiId/installments")
  async recordInstallment(
    @CurrentUser() user: AuthenticatedUser,
    @Param("emiId") emiId: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key: string | undefined,
    @Res({ passthrough: true }) response: Response
  ): Promise<EmiInstallmentMutationResult> {
    const parsedEmiId = EmiPlanIdSchema.parse(emiId);
    const result = await this.mutations.recordInstallment(
      user.id,
      parsedEmiId,
      CreateEmiInstallmentSchema.parse(body),
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed) {
      response.status(200).setHeader("Idempotency-Replayed", "true");
    } else {
      response.setHeader(
        "Location",
        `/api/v1/emis/${parsedEmiId}/installments/${result.result.installment.id}`
      );
    }
    return result.result;
  }

  @Patch(":emiId/installments/:installmentId")
  async updateInstallment(
    @CurrentUser() user: AuthenticatedUser,
    @Param("emiId") emiId: string,
    @Param("installmentId") installmentId: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key: string | undefined,
    @Res({ passthrough: true }) response: Response
  ): Promise<EmiInstallmentMutationResult> {
    const result = await this.mutations.updateInstallment(
      user.id,
      EmiPlanIdSchema.parse(emiId),
      EmiInstallmentIdSchema.parse(installmentId),
      UpdateEmiInstallmentSchema.parse(body),
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed) response.setHeader("Idempotency-Replayed", "true");
    return result.result;
  }

  @Delete(":emiId/installments/:installmentId")
  async deleteInstallment(
    @CurrentUser() user: AuthenticatedUser,
    @Param("emiId") emiId: string,
    @Param("installmentId") installmentId: string,
    @Headers("idempotency-key") key: string | undefined,
    @Res({ passthrough: true }) response: Response
  ): Promise<EmiPlan> {
    const result = await this.mutations.deleteInstallment(
      user.id,
      EmiPlanIdSchema.parse(emiId),
      EmiInstallmentIdSchema.parse(installmentId),
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed) response.setHeader("Idempotency-Replayed", "true");
    return result.result;
  }
}
