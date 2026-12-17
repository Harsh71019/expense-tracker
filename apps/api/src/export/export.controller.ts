import { Controller, Get, Header, Query, Res } from "@nestjs/common";
import { ExportCsvQuerySchema, type ExportPreview } from "@treasury-ops/shared";
import type { Response } from "express";

import type { AuthenticatedUser } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { ExportService } from "./export.service.js";

@Controller("v1/export")
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Get("preview")
  @Header("Cache-Control", "no-store")
  preview(@CurrentUser() user: AuthenticatedUser, @Query() query: unknown): Promise<ExportPreview> {
    return this.exportService.preview(user.id, ExportCsvQuerySchema.parse(query));
  }

  @Get("csv")
  async csv(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: unknown,
    @Res() response: Response
  ): Promise<void> {
    const csv = await this.exportService.generateCsv(user.id, ExportCsvQuerySchema.parse(query));
    response
      .status(200)
      .setHeader("Cache-Control", "no-store")
      .setHeader("Content-Type", "text/csv; charset=utf-8")
      .setHeader("Content-Disposition", 'attachment; filename="treasury-ops-export.csv"')
      .send(csv);
  }
}
