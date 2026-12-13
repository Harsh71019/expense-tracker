import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import {
  AccountIdSchema,
  ImportBatchIdSchema,
  PreviewStagedRowsQuerySchema,
  StagedRowIdSchema,
  UpdateStagedRowSchema,
  UploadImportMetadataSchema,
  type AccountImportMapping,
  type ImportBatch,
  type ImportReconciliationSummary,
  type ImportsOverview,
  type StagedRow,
  type StagedRowPage
} from "@treasury-ops/shared";
import type { Response } from "express";
import { z } from "zod";

import type { AuthenticatedUser } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { InvalidImportFileError } from "../common/errors/invalid-import-file.error.js";
import { csvUploadInterceptor } from "../common/http/csv-upload.js";
import { ImportsService } from "./imports.service.js";

const MetadataFieldSchema = z.object({
  accountId: z.string(),
  mapping: z.string(),
  reconciliation: z.string().optional()
});

/**
 * `@types/multer@2.x` augments a global `Express.Multer.File` namespace that
 * `@types/express@5` no longer declares — an upstream incompatibility, not
 * fixable from application code. Declaring the shape we actually use
 * locally avoids depending on that broken global merge.
 */
type UploadedCsvFile = Readonly<{
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}>;

@Controller("v1/imports")
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Post()
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 3_600_000, blockDuration: 3_600_000 } })
  @UseInterceptors(csvUploadInterceptor)
  async upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedCsvFile | undefined,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response
  ): Promise<ImportBatch> {
    if (file === undefined) {
      throw new InvalidImportFileError('No file was uploaded under the "file" field.');
    }

    const { accountId, mapping, reconciliation } = UploadImportMetadataSchema.parse(
      parseMetadataFields(body)
    );
    const batch =
      reconciliation === undefined
        ? await this.imports.createBatch(
            user.id,
            accountId,
            file.originalname,
            file.mimetype,
            file.buffer,
            mapping
          )
        : await this.imports.createBatch(
            user.id,
            accountId,
            file.originalname,
            file.mimetype,
            file.buffer,
            mapping,
            reconciliation
          );
    response.setHeader("Location", `/api/v1/imports/${batch.id}`);
    return batch;
  }

  @Get("overview")
  overview(@CurrentUser() user: AuthenticatedUser): Promise<ImportsOverview> {
    return this.imports.getOverview(user.id);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<ImportBatch[]> {
    return this.imports.list(user.id);
  }

  @Get("accounts/:accountId/mapping")
  async savedMapping(
    @CurrentUser() user: AuthenticatedUser,
    @Param("accountId") accountId: string
  ): Promise<AccountImportMapping> {
    const mapping = await this.imports.getSavedMapping(user.id, AccountIdSchema.parse(accountId));
    return { mapping };
  }

  @Get(":importBatchId/preview")
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Param("importBatchId") importBatchId: string,
    @Query() query: unknown
  ): Promise<StagedRowPage> {
    const { cursor, limit } = PreviewStagedRowsQuerySchema.parse(query);
    return this.imports.preview(user.id, ImportBatchIdSchema.parse(importBatchId), cursor, limit);
  }

  @Get(":importBatchId/reconciliation")
  reconciliation(
    @CurrentUser() user: AuthenticatedUser,
    @Param("importBatchId") importBatchId: string
  ): Promise<ImportReconciliationSummary> {
    return this.imports.getReconciliationSummary(user.id, ImportBatchIdSchema.parse(importBatchId));
  }

  @Patch(":importBatchId/rows/:stagedRowId")
  updateRow(
    @CurrentUser() user: AuthenticatedUser,
    @Param("importBatchId") importBatchId: string,
    @Param("stagedRowId") stagedRowId: string,
    @Body() body: unknown
  ): Promise<StagedRow> {
    return this.imports.updateRow(
      user.id,
      ImportBatchIdSchema.parse(importBatchId),
      StagedRowIdSchema.parse(stagedRowId),
      UpdateStagedRowSchema.parse(body)
    );
  }

  @Post(":importBatchId/commit")
  @HttpCode(202)
  commit(
    @CurrentUser() user: AuthenticatedUser,
    @Param("importBatchId") importBatchId: string
  ): Promise<ImportBatch> {
    return this.imports.requestCommit(user.id, ImportBatchIdSchema.parse(importBatchId));
  }

  @Post(":importBatchId/revert")
  @HttpCode(202)
  revert(
    @CurrentUser() user: AuthenticatedUser,
    @Param("importBatchId") importBatchId: string
  ): Promise<ImportBatch> {
    return this.imports.requestRevert(user.id, ImportBatchIdSchema.parse(importBatchId));
  }

  @Delete(":importBatchId")
  @HttpCode(204)
  delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param("importBatchId") importBatchId: string
  ): Promise<void> {
    return this.imports.deleteBatch(user.id, ImportBatchIdSchema.parse(importBatchId));
  }
}

function parseMetadataFields(body: unknown): unknown {
  const { accountId, mapping, reconciliation } = MetadataFieldSchema.parse(body);
  let parsedMapping: unknown;
  let parsedReconciliation: unknown;
  try {
    parsedMapping = JSON.parse(mapping);
  } catch {
    throw new InvalidImportFileError('The "mapping" field must be valid JSON.');
  }
  if (reconciliation !== undefined) {
    try {
      parsedReconciliation = JSON.parse(reconciliation);
    } catch {
      throw new InvalidImportFileError('The "reconciliation" field must be valid JSON.');
    }
  }
  return {
    accountId,
    mapping: parsedMapping,
    ...(parsedReconciliation === undefined ? {} : { reconciliation: parsedReconciliation })
  };
}
