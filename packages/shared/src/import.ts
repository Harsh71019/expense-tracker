import { z } from "zod";

import { AccountIdSchema } from "./account.js";
import { CategoryIdSchema } from "./category.js";
import { CategorySuggestionSchema } from "./category-suggestion.js";
import { NearDuplicateResultSchema } from "./near-duplicate.js";
import { PageInfoSchema } from "./pagination.js";
import { TransactionIdSchema, TransactionTypeSchema } from "./transaction.js";

/** AGENTS.md §8: "respect the existing caps (5MB, 50k rows, MIME check)." */
export const MAX_IMPORT_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 50_000;
export const ALLOWED_IMPORT_FILE_EXTENSIONS = [".csv"] as const;
export const ALLOWED_IMPORT_MIME_TYPES = [
  "text/csv",
  "application/vnd.ms-excel",
  "application/csv",
  "text/plain"
] as const;

export const DateFormatSchema = z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]);

export const AmountConventionSchema = z.enum(["single_signed", "debit_credit_cols"]);

export const ImportBatchIdSchema = z.string().uuid("Import batch id must be a UUID.");

export const StagedRowIdSchema = z.string().uuid("Staged row id must be a UUID.");

export const ColumnMappingSchema = z
  .object({
    date: z.string().trim().min(1),
    description: z.string().trim().min(1),
    dateFormat: DateFormatSchema,
    amountConvention: AmountConventionSchema,
    amount: z.string().trim().min(1).optional(),
    debit: z.string().trim().min(1).optional(),
    credit: z.string().trim().min(1).optional(),
    reference: z.string().trim().min(1).optional(),
    balance: z.string().trim().min(1).optional()
  })
  .refine((value) => value.amountConvention !== "single_signed" || value.amount !== undefined, {
    message: "single_signed mapping requires an amount column.",
    path: ["amount"]
  })
  .refine(
    (value) =>
      value.amountConvention !== "debit_credit_cols" ||
      (value.debit !== undefined && value.credit !== undefined),
    {
      message: "debit_credit_cols mapping requires both debit and credit columns.",
      path: ["debit"]
    }
  );

export const ImportBatchStatusSchema = z.enum([
  "pending",
  "pending_parse",
  "parsing",
  "staged",
  "commit_queued",
  "committing",
  "committed",
  "revert_queued",
  "reverting",
  "reverted",
  "failed"
]);

export const ImportFailureCodeSchema = z.enum(["invalid_csv", "parse_retries_exhausted"]);

export const ImportBatchStatsSchema = z.object({
  total: z.number().int().min(0),
  staged: z.number().int().min(0),
  duplicates: z.number().int().min(0),
  committed: z.number().int().min(0)
});

const StatementCalendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD calendar date.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Use a real calendar date.");

export const StatementReconciliationInputSchema = z
  .object({
    periodFrom: StatementCalendarDateSchema,
    periodThrough: StatementCalendarDateSchema,
    referenceColumn: z.string().trim().min(1).optional(),
    balanceColumn: z.string().trim().min(1)
  })
  .refine((value) => value.periodFrom <= value.periodThrough, {
    message: "Statement start date must be on or before its end date.",
    path: ["periodThrough"]
  });

export const ImportReconciliationSchema = StatementReconciliationInputSchema.extend({
  statementOpeningBalanceMinor: z.number().int().safe().optional(),
  statementClosingBalanceMinor: z.number().int().safe().optional(),
  balanceChainValid: z.boolean().optional(),
  balanceProblemRows: z.array(z.number().int().positive()).optional()
});

export const ImportReconciliationSummarySchema = z.object({
  periodFrom: StatementCalendarDateSchema,
  periodThrough: StatementCalendarDateSchema,
  statementOpeningBalanceMinor: z.number().int().safe().optional(),
  statementClosingBalanceMinor: z.number().int().safe().optional(),
  ledgerOpeningBalanceMinor: z.number().int().safe(),
  ledgerClosingBalanceMinor: z.number().int().safe(),
  projectedClosingBalanceMinor: z.number().int().safe(),
  openingDifferenceMinor: z.number().int().safe().optional(),
  closingDifferenceMinor: z.number().int().safe().optional(),
  balanceChainValid: z.boolean(),
  matchedRows: z.number().int().min(0),
  rowsToAdd: z.number().int().min(0),
  rowsNeedingReview: z.number().int().min(0),
  reconciled: z.boolean()
});

export const ImportBatchSchema = z.object({
  id: ImportBatchIdSchema,
  userId: z.string().min(1),
  accountId: AccountIdSchema,
  filename: z.string().min(1),
  fileHash: z.string().min(1),
  mapping: ColumnMappingSchema,
  reconciliation: ImportReconciliationSchema.optional(),
  status: ImportBatchStatusSchema,
  failureCode: ImportFailureCodeSchema.optional(),
  failedAt: z.coerce.date().optional(),
  stats: ImportBatchStatsSchema,
  committedAt: z.coerce.date().optional(),
  revertedAt: z.coerce.date().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const ParsedRowSchema = z.object({
  occurredAt: z.coerce.date(),
  amountMinor: z.number().int().positive(),
  type: TransactionTypeSchema,
  description: z.string()
});

export const StagedRowSchema = z.object({
  id: StagedRowIdSchema,
  batchId: ImportBatchIdSchema,
  rowNumber: z.number().int().positive(),
  raw: z.record(z.string(), z.string()),
  parsed: ParsedRowSchema.optional(),
  dedupeHash: z.string().optional(),
  dedupeFingerprintV2: z.string().optional(),
  suggestedCategoryId: CategoryIdSchema.optional(),
  categorySuggestion: CategorySuggestionSchema.optional(),
  nearDuplicateResult: NearDuplicateResultSchema.optional(),
  matchedTransactionId: TransactionIdSchema.optional(),
  statementReference: z.string().optional(),
  statementClosingBalanceMinor: z.number().int().safe().optional(),
  problems: z.array(z.string()),
  isDuplicate: z.boolean(),
  include: z.boolean()
});

export const UploadImportMetadataSchema = z.object({
  accountId: AccountIdSchema,
  mapping: ColumnMappingSchema,
  reconciliation: StatementReconciliationInputSchema.optional()
});

/**
 * IMPLEMENTATION-PLAN.md Phase 3: "ship HDFC + ICICI presets." Column
 * headers are the commonly-documented ones for each bank's "download
 * statement as CSV" export — a starting point for the mapping form, not a
 * guarantee. Real headers vary by account type, date range, and export
 * settings; the user can still edit every field after picking a preset.
 */
export const COLUMN_MAPPING_PRESETS = {
  hdfc: {
    date: "Date",
    description: "Narration",
    dateFormat: "DD/MM/YYYY",
    amountConvention: "debit_credit_cols",
    debit: "Withdrawal Amt.",
    credit: "Deposit Amt.",
    reference: "Chq./Ref.No.",
    balance: "Closing Balance"
  },
  icici: {
    date: "Transaction Date",
    description: "Transaction Remarks",
    dateFormat: "DD/MM/YYYY",
    amountConvention: "debit_credit_cols",
    debit: "Withdrawal Amount (INR)",
    credit: "Deposit Amount (INR)",
    reference: "Cheque Number",
    balance: "Balance (INR)"
  }
} as const satisfies Record<string, ColumnMapping>;

export type ColumnMappingPresetName = keyof typeof COLUMN_MAPPING_PRESETS;

export const AccountImportMappingSchema = z.object({
  mapping: ColumnMappingSchema.nullable()
});

export const PreviewStagedRowsQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50)
});

export const StagedRowPageSchema = z.object({
  items: z.array(StagedRowSchema),
  pageInfo: PageInfoSchema
});

export const UpdateStagedRowSchema = z
  .object({
    include: z.boolean().optional(),
    suggestedCategoryId: CategoryIdSchema.nullable().optional(),
    matchedTransactionId: TransactionIdSchema.nullable().optional()
  })
  .refine(
    (value) =>
      value.include !== undefined ||
      value.suggestedCategoryId !== undefined ||
      value.matchedTransactionId !== undefined,
    { message: "At least one field must be provided." }
  );

export const ImportsOverviewSummarySchema = z.object({
  totalBatches: z.number().int().min(0),
  committedBatches: z.number().int().min(0),
  revertedBatches: z.number().int().min(0),
  failedBatches: z.number().int().min(0),
  totalRowsImported: z.number().int().min(0),
  totalRowsSkipped: z.number().int().min(0)
});

export const ImportsOverviewSchema = z.object({
  summary: ImportsOverviewSummarySchema,
  batches: z.array(ImportBatchSchema)
});

export type DateFormat = z.infer<typeof DateFormatSchema>;
export type AmountConvention = z.infer<typeof AmountConventionSchema>;
export type ColumnMapping = z.infer<typeof ColumnMappingSchema>;
export type ImportBatchId = z.infer<typeof ImportBatchIdSchema>;
export type StagedRowId = z.infer<typeof StagedRowIdSchema>;
export type ImportBatchStatus = z.infer<typeof ImportBatchStatusSchema>;
export type ImportFailureCode = z.infer<typeof ImportFailureCodeSchema>;
export type ImportBatchStats = z.infer<typeof ImportBatchStatsSchema>;
export type StatementReconciliationInput = z.infer<typeof StatementReconciliationInputSchema>;
export type ImportReconciliation = z.infer<typeof ImportReconciliationSchema>;
export type ImportReconciliationSummary = z.infer<typeof ImportReconciliationSummarySchema>;
export type ImportBatch = z.infer<typeof ImportBatchSchema>;
export type ParsedRow = z.infer<typeof ParsedRowSchema>;
export type StagedRow = z.infer<typeof StagedRowSchema>;
export type UploadImportMetadata = z.infer<typeof UploadImportMetadataSchema>;
export type PreviewStagedRowsQuery = z.infer<typeof PreviewStagedRowsQuerySchema>;
export type StagedRowPage = z.infer<typeof StagedRowPageSchema>;
export type UpdateStagedRow = z.infer<typeof UpdateStagedRowSchema>;
export type AccountImportMapping = z.infer<typeof AccountImportMappingSchema>;
export type ImportsOverviewSummary = z.infer<typeof ImportsOverviewSummarySchema>;
export type ImportsOverview = z.infer<typeof ImportsOverviewSchema>;
