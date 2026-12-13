import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Optional,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  ServiceUnavailableException
} from "@nestjs/common";
import {
  CategoriesOverviewQuerySchema,
  CategoryIdSchema,
  CreateCategorySchema,
  ListCategoriesQuerySchema,
  UpdateCategorySchema,
  UpdateCategoryGroupSchema,
  type CategoriesOverview,
  type Category
} from "@treasury-ops/shared";
import type { Response } from "express";
import { z } from "zod";

import type { AuthenticatedUser } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { RequireScopes } from "../auth/require-scopes.decorator.js";
import { CategoryOverviewService } from "./category-overview.service.js";
import { CategoryService } from "./category.service.js";
import { CategoryMutationService } from "./category-mutation.service.js";

const IdempotencyKeySchema = z.string().uuid();

@Controller("v1/categories")
export class CategoryController {
  constructor(
    private readonly categories: CategoryService,
    private readonly mutations?: CategoryMutationService,
    @Optional() private readonly overviewService?: CategoryOverviewService
  ) {}
  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
    @Res({ passthrough: true }) response?: Response
  ): Promise<Category> {
    const input = CreateCategorySchema.parse(body);
    if (this.mutations === undefined) return this.categories.create(user.id, input);
    const result = await this.mutations.create(user.id, input, IdempotencyKeySchema.parse(key));
    if (result.replayed && response !== undefined) {
      response.status(200).setHeader("Idempotency-Replayed", "true");
    }
    return result.result;
  }
  @Get("overview")
  overview(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: unknown = {}
  ): Promise<CategoriesOverview> {
    if (this.overviewService === undefined) {
      throw new ServiceUnavailableException("Category overview service is unavailable.");
    }
    const parsed = CategoriesOverviewQuerySchema.parse(query);
    return this.overviewService.getOverview(user.id, parsed.period);
  }

  @Get()
  @RequireScopes({ categories: ["read"] })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: unknown = {}): Promise<Category[]> {
    const parsed = ListCategoriesQuerySchema.parse(query);
    return this.categories.list(user.id, parsed.includeArchived);
  }

  @Put(":categoryId")
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("categoryId") categoryId: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
    @Res({ passthrough: true }) response?: Response
  ): Promise<Category> {
    const parsedId = CategoryIdSchema.parse(categoryId);
    const input = UpdateCategorySchema.parse(body);
    if (this.mutations === undefined) return this.categories.update(user.id, parsedId, input);
    const result = await this.mutations.update(
      user.id,
      parsedId,
      input,
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed && response !== undefined) {
      response.status(200).setHeader("Idempotency-Replayed", "true");
    }
    return result.result;
  }
  @Patch(":categoryId/archive")
  @HttpCode(204)
  async archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param("categoryId") categoryId: string,
    @Headers("idempotency-key") key?: string,
    @Res({ passthrough: true }) response?: Response
  ): Promise<void> {
    const parsedId = CategoryIdSchema.parse(categoryId);
    if (this.mutations === undefined) return this.categories.archive(user.id, parsedId);
    const result = await this.mutations.archive(user.id, parsedId, IdempotencyKeySchema.parse(key));
    if (result.replayed && response !== undefined) {
      response.setHeader("Idempotency-Replayed", "true");
    }
  }

  @Patch(":categoryId/unarchive")
  async unarchive(
    @CurrentUser() user: AuthenticatedUser,
    @Param("categoryId") categoryId: string,
    @Headers("idempotency-key") key?: string,
    @Res({ passthrough: true }) response?: Response
  ): Promise<Category> {
    const parsedId = CategoryIdSchema.parse(categoryId);
    if (this.mutations === undefined) return this.categories.unarchive(user.id, parsedId);
    const result = await this.mutations.unarchive(
      user.id,
      parsedId,
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed && response !== undefined) {
      response.status(200).setHeader("Idempotency-Replayed", "true");
    }
    return result.result;
  }

  @Delete(":categoryId/permanent")
  @HttpCode(204)
  async permanentlyDelete(
    @CurrentUser() user: AuthenticatedUser,
    @Param("categoryId") categoryId: string,
    @Headers("idempotency-key") key?: string,
    @Res({ passthrough: true }) response?: Response
  ): Promise<void> {
    const parsedId = CategoryIdSchema.parse(categoryId);
    if (this.mutations === undefined) {
      return this.categories.permanentlyDelete(user.id, parsedId);
    }
    const result = await this.mutations.permanentlyDelete(
      user.id,
      parsedId,
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed && response !== undefined) {
      response.setHeader("Idempotency-Replayed", "true");
    }
  }

  @Patch(":categoryId/group")
  async updateGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param("categoryId") categoryId: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
    @Res({ passthrough: true }) response?: Response
  ): Promise<Category> {
    const parsedId = CategoryIdSchema.parse(categoryId);
    const input = UpdateCategoryGroupSchema.parse(body);
    if (this.mutations === undefined) return this.categories.updateGroup(user.id, parsedId, input);
    const result = await this.mutations.updateGroup(
      user.id,
      parsedId,
      input,
      IdempotencyKeySchema.parse(key)
    );
    if (result.replayed && response !== undefined) {
      response.status(200).setHeader("Idempotency-Replayed", "true");
    }
    return result.result;
  }
}
