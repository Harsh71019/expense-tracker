import { z } from "zod";

import { AccountIdSchema } from "./account.js";
import { PageInfoSchema } from "./pagination.js";

// Not imported from ./transaction.js: transaction.ts -> asset.ts (for
// AssetIdSchema) -> receivable.ts (for NetWorthReceivableSchema) already
// forms a cycle, and this file importing TransactionIdSchema back from
// transaction.ts would close a second, three-way cycle -- under ESM's
// circular-import evaluation order that leaves TransactionIdSchema
// undefined here at module-init time. Same literal definition, just local.
const TransactionIdSchema = z.string().uuid("Transaction id must be a UUID.");

const PositiveMinorSchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const NonNegativeMinorSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const CounterpartyNameSchema = z.string().trim().min(1).max(80);
const ReceivableNoteSchema = z.string().trim().max(500);
const CorrectionReasonSchema = z.string().trim().min(1).max(300);

export const ReceivableIdSchema = z.string().uuid("Receivable id must be a UUID.");
export const ReceivableEventIdSchema = z.string().uuid("Receivable event id must be a UUID.");
export const ReceivableStatusSchema = z.enum(["active", "settled", "cancelled"]);
export const ReceivableEventKindSchema = z.enum([
  "opening",
  "repayment",
  "correction_increase",
  "correction_decrease",
  "legacy_increase",
  "legacy_decrease"
]);

const ReceivableOpenDatesShape = {
  openedAt: z.coerce.date(),
  dueAt: z.coerce.date().optional()
};

function refineDueNotBeforeOpened<T extends { openedAt: Date; dueAt?: Date | undefined }>(
  value: T
) {
  return value.dueAt === undefined || value.dueAt.getTime() >= value.openedAt.getTime();
}

export const CreateReceivableSchema = z.discriminatedUnion("fundingMode", [
  z
    .object({
      fundingMode: z.literal("lend_now"),
      counterpartyName: CounterpartyNameSchema,
      principalMinor: PositiveMinorSchema,
      accountId: AccountIdSchema,
      ...ReceivableOpenDatesShape,
      note: ReceivableNoteSchema.optional(),
      description: z.string().trim().min(1).max(500)
    })
    .strict()
    .refine(refineDueNotBeforeOpened, {
      message: "dueAt must not precede openedAt.",
      path: ["dueAt"]
    }),
  z
    .object({
      fundingMode: z.literal("opening_balance"),
      counterpartyName: CounterpartyNameSchema,
      outstandingMinor: PositiveMinorSchema,
      ...ReceivableOpenDatesShape,
      note: ReceivableNoteSchema.optional()
    })
    .strict()
    .refine(refineDueNotBeforeOpened, {
      message: "dueAt must not precede openedAt.",
      path: ["dueAt"]
    })
]);

export const UpdateReceivableMetadataSchema = z
  .object({
    counterpartyName: CounterpartyNameSchema.optional(),
    note: ReceivableNoteSchema.nullable().optional(),
    dueAt: z.coerce.date().nullable().optional()
  })
  .strict()
  .refine(
    (value) =>
      value.counterpartyName !== undefined || value.note !== undefined || value.dueAt !== undefined,
    { message: "At least one field must be provided." }
  );

export const RecordReceivableRepaymentSchema = z.discriminatedUnion("captureMode", [
  z
    .object({
      captureMode: z.literal("receive_now"),
      accountId: AccountIdSchema,
      amountMinor: PositiveMinorSchema,
      occurredAt: z.coerce.date(),
      description: z.string().trim().min(1).max(500)
    })
    .strict(),
  z
    .object({
      captureMode: z.literal("link_existing"),
      transactionId: TransactionIdSchema
    })
    .strict()
]);

export const CreateReceivableCorrectionSchema = z
  .object({
    direction: z.enum(["increase", "decrease"]),
    amountMinor: PositiveMinorSchema,
    reason: CorrectionReasonSchema
  })
  .strict();

export const ListReceivablesQuerySchema = z.object({
  status: z.enum(["active", "settled", "cancelled", "all"]).default("active"),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

export const ListReceivableEventsQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

export const ReceivableEventSchema = z.object({
  id: ReceivableEventIdSchema,
  receivableId: ReceivableIdSchema,
  kind: ReceivableEventKindSchema,
  amountMinor: PositiveMinorSchema,
  occurredAt: z.coerce.date(),
  transactionId: TransactionIdSchema.optional(),
  reason: CorrectionReasonSchema.optional(),
  isReversed: z.boolean(),
  createdAt: z.coerce.date()
});

// Raw stored metadata only (no derived balance/status) -- the shape a
// repository row maps to before the service layer attaches the aggregated
// fields below. Not part of the public API response.
export const StoredReceivableSchema = z.object({
  id: ReceivableIdSchema,
  userId: z.string().min(1),
  counterpartyName: CounterpartyNameSchema,
  note: ReceivableNoteSchema.optional(),
  openedAt: z.coerce.date(),
  dueAt: z.coerce.date().optional(),
  legacyAssetId: z.string().uuid().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const ReceivableSchema = z.object({
  id: ReceivableIdSchema,
  counterpartyName: CounterpartyNameSchema,
  note: ReceivableNoteSchema.optional(),
  openedAt: z.coerce.date(),
  dueAt: z.coerce.date().optional(),
  outstandingMinor: NonNegativeMinorSchema,
  confirmedRepaidMinor: NonNegativeMinorSchema,
  repaymentCount: z.number().int().min(0),
  status: ReceivableStatusSchema,
  isMigrated: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const ReceivablePageSchema = z.object({
  items: z.array(ReceivableSchema),
  pageInfo: PageInfoSchema
});

// Global totals across every one of the user's receivables, independent of
// any list page/filter -- backs the Debt Given summary cards.
export const ReceivableSummarySchema = z.object({
  totalOutstandingMinor: NonNegativeMinorSchema,
  totalConfirmedRepaidMinor: NonNegativeMinorSchema,
  activeCount: z.number().int().min(0),
  dueCount: z.number().int().min(0)
});

export const ReceivableEventPageSchema = z.object({
  items: z.array(ReceivableEventSchema),
  pageInfo: PageInfoSchema
});

export const ReceivableMutationResultSchema = z.object({
  receivable: ReceivableSchema,
  event: ReceivableEventSchema,
  transactionId: TransactionIdSchema.optional()
});

export const NetWorthReceivableSchema = z.object({
  receivableId: ReceivableIdSchema,
  counterpartyName: CounterpartyNameSchema,
  outstandingMinor: NonNegativeMinorSchema,
  asOf: z.coerce.date()
});

export const ReceivableAgingBucketKeySchema = z.enum(["lt_30d", "d30_90", "gt_90d"]);

export const ReceivableAgingBucketSchema = z.object({
  bucket: ReceivableAgingBucketKeySchema,
  label: z.string().min(1),
  count: z.number().int().min(0),
  outstandingMinor: NonNegativeMinorSchema,
  sharePct: z.number().min(0).max(100)
});

export const ReceivableCounterpartyBreakdownSchema = z.object({
  counterpartyName: CounterpartyNameSchema,
  activeCount: z.number().int().min(0),
  settledCount: z.number().int().min(0),
  outstandingMinor: NonNegativeMinorSchema,
  confirmedRepaidMinor: NonNegativeMinorSchema,
  recoveryRatePct: z.number().min(0).max(100),
  overdueCount: z.number().int().min(0),
  shareOfOutstandingPct: z.number().min(0).max(100)
});

export const ReceivablesOverviewSummarySchema = z.object({
  totalOutstandingMinor: NonNegativeMinorSchema,
  totalConfirmedRepaidMinor: NonNegativeMinorSchema,
  totalOriginalPrincipalMinor: NonNegativeMinorSchema,
  recoveryRatePct: z.number().min(0).max(100),
  activeCount: z.number().int().min(0),
  settledCount: z.number().int().min(0),
  cancelledCount: z.number().int().min(0),
  overdueCount: z.number().int().min(0),
  overdueMinor: NonNegativeMinorSchema,
  repaidLast30dMinor: NonNegativeMinorSchema,
  repaidLast30dCount: z.number().int().min(0),
  counterpartyCount: z.number().int().min(0)
});

export const ReceivablesOverviewSchema = z.object({
  summary: ReceivablesOverviewSummarySchema,
  agingBuckets: z.array(ReceivableAgingBucketSchema),
  byCounterparty: z.array(ReceivableCounterpartyBreakdownSchema)
});

export type ReceivableId = z.infer<typeof ReceivableIdSchema>;
export type ReceivableEventId = z.infer<typeof ReceivableEventIdSchema>;
export type ReceivableStatus = z.infer<typeof ReceivableStatusSchema>;
export type ReceivableEventKind = z.infer<typeof ReceivableEventKindSchema>;
export type CreateReceivable = z.infer<typeof CreateReceivableSchema>;
export type UpdateReceivableMetadata = z.infer<typeof UpdateReceivableMetadataSchema>;
export type RecordReceivableRepayment = z.infer<typeof RecordReceivableRepaymentSchema>;
export type CreateReceivableCorrection = z.infer<typeof CreateReceivableCorrectionSchema>;
export type ListReceivablesQuery = z.infer<typeof ListReceivablesQuerySchema>;
export type ListReceivableEventsQuery = z.infer<typeof ListReceivableEventsQuerySchema>;
export type ReceivableEvent = z.infer<typeof ReceivableEventSchema>;
export type StoredReceivable = z.infer<typeof StoredReceivableSchema>;
export type Receivable = z.infer<typeof ReceivableSchema>;
export type ReceivablePage = z.infer<typeof ReceivablePageSchema>;
export type ReceivableSummary = z.infer<typeof ReceivableSummarySchema>;
export type ReceivableEventPage = z.infer<typeof ReceivableEventPageSchema>;
export type ReceivableMutationResult = z.infer<typeof ReceivableMutationResultSchema>;
export type NetWorthReceivable = z.infer<typeof NetWorthReceivableSchema>;
export type ReceivableAgingBucketKey = z.infer<typeof ReceivableAgingBucketKeySchema>;
export type ReceivableAgingBucket = z.infer<typeof ReceivableAgingBucketSchema>;
export type ReceivableCounterpartyBreakdown = z.infer<typeof ReceivableCounterpartyBreakdownSchema>;
export type ReceivablesOverviewSummary = z.infer<typeof ReceivablesOverviewSummarySchema>;
export type ReceivablesOverview = z.infer<typeof ReceivablesOverviewSchema>;
