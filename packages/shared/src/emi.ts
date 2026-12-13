import { z } from "zod";

import { AccountIdSchema, AccountSchema } from "./account.js";
import { PositiveMinorAmountSchema } from "./money.js";
import { PageInfoSchema } from "./pagination.js";
import { TransactionIdSchema, TransactionSchema } from "./transaction.js";

const NonNegativeMinorSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const AccountBalanceMinorSchema = z
  .number()
  .int()
  .min(Number.MIN_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER);

export const EmiPlanIdSchema = z.string().uuid("EMI plan id must be a UUID.");
export const EmiInstallmentIdSchema = z.string().uuid("EMI installment id must be a UUID.");

export const EmiPlanStatusSchema = z.enum(["active", "completed", "cancelled"]);

export const NextExpectedEmiInstallmentSchema = z.object({
  installmentNumber: z.number().int().min(1).max(120),
  expectedDate: z.coerce.date().nullable(),
  expectedPrincipalMinor: PositiveMinorAmountSchema,
  expectedInterestMinor: NonNegativeMinorSchema.nullable(),
  expectedTotalMinor: PositiveMinorAmountSchema
});

export const EmiPlanSchema = z.object({
  id: EmiPlanIdSchema,
  userId: z.string().min(1),
  accountId: AccountIdSchema,
  accountName: z.string().min(1).optional(),
  name: z.string().trim().min(1).max(120),
  merchantName: z.string().trim().min(1).max(120).nullable(),
  originalPrincipalMinor: PositiveMinorAmountSchema,
  totalInstallments: z.number().int().min(1).max(120),
  interestRateBps: z.number().int().min(0).max(100_000).nullable(),
  expectedMonthlyPrincipalMinor: PositiveMinorAmountSchema.nullable(),
  expectedMonthlyInterestMinor: NonNegativeMinorSchema.nullable(),
  startDate: z.coerce.date(),
  firstInstallmentDate: z.coerce.date().nullable(),
  billingDay: z.number().int().min(1).max(31).nullable(),
  status: EmiPlanStatusSchema,
  purchaseTransactionId: TransactionIdSchema.nullable(),
  conversionCreditTransactionId: TransactionIdSchema.nullable(),
  notes: z.string().trim().max(500).nullable(),
  observedInstallmentsCount: z.number().int().min(0).max(120),
  remainingInstallmentsCount: z.number().int().min(0).max(120),
  billedPrincipalMinor: NonNegativeMinorSchema,
  billedInterestMinor: NonNegativeMinorSchema,
  remainingPrincipalMinor: NonNegativeMinorSchema,
  nextExpectedInstallment: NextExpectedEmiInstallmentSchema.nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const EmiInstallmentSchema = z.object({
  id: EmiInstallmentIdSchema,
  userId: z.string().min(1),
  emiPlanId: EmiPlanIdSchema,
  installmentNumber: z.number().int().min(1).max(120),
  billedAt: z.coerce.date(),
  principalMinor: NonNegativeMinorSchema,
  interestMinor: NonNegativeMinorSchema,
  totalMinor: PositiveMinorAmountSchema,
  principalTransactionId: TransactionIdSchema.nullable(),
  interestTransactionId: TransactionIdSchema.nullable(),
  principalTransaction: TransactionSchema.nullable().optional(),
  interestTransaction: TransactionSchema.nullable().optional(),
  notes: z.string().trim().max(500).nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const EmiPlanDetailSchema = z.object({
  plan: EmiPlanSchema,
  account: AccountSchema,
  purchaseTransaction: TransactionSchema.nullable(),
  conversionCreditTransaction: TransactionSchema.nullable(),
  installments: z.array(EmiInstallmentSchema),
  nextExpectedInstallment: NextExpectedEmiInstallmentSchema.nullable()
});

export const EmiPlanPageSchema = z.object({
  items: z.array(EmiPlanSchema),
  pageInfo: PageInfoSchema
});

export const ListEmiPlansQuerySchema = z.object({
  accountId: AccountIdSchema.optional(),
  status: EmiPlanStatusSchema.optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50)
});

export const CreateEmiPlanSchema = z.object({
  accountId: AccountIdSchema,
  name: z.string().trim().min(1).max(120),
  merchantName: z.string().trim().min(1).max(120).optional(),
  originalPrincipalMinor: PositiveMinorAmountSchema,
  totalInstallments: z.number().int().min(1).max(120),
  interestRateBps: z.number().int().min(0).max(100_000).optional(),
  expectedMonthlyPrincipalMinor: PositiveMinorAmountSchema.optional(),
  expectedMonthlyInterestMinor: NonNegativeMinorSchema.optional(),
  startDate: z.coerce.date(),
  firstInstallmentDate: z.coerce.date().optional(),
  billingDay: z.number().int().min(1).max(31).optional(),
  status: EmiPlanStatusSchema.default("active"),
  purchaseTransactionId: TransactionIdSchema.optional(),
  conversionCreditTransactionId: TransactionIdSchema.optional(),
  notes: z.string().trim().max(500).optional()
});

export const UpdateEmiPlanSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    merchantName: z.string().trim().min(1).max(120).nullable().optional(),
    originalPrincipalMinor: PositiveMinorAmountSchema.optional(),
    totalInstallments: z.number().int().min(1).max(120).optional(),
    interestRateBps: z.number().int().min(0).max(100_000).nullable().optional(),
    expectedMonthlyPrincipalMinor: PositiveMinorAmountSchema.nullable().optional(),
    expectedMonthlyInterestMinor: NonNegativeMinorSchema.nullable().optional(),
    startDate: z.coerce.date().optional(),
    firstInstallmentDate: z.coerce.date().nullable().optional(),
    billingDay: z.number().int().min(1).max(31).nullable().optional(),
    status: EmiPlanStatusSchema.optional(),
    purchaseTransactionId: TransactionIdSchema.nullable().optional(),
    conversionCreditTransactionId: TransactionIdSchema.nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional()
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "At least one field must be provided to update an EMI plan."
  });

export const CreateEmiInstallmentSchema = z
  .object({
    installmentNumber: z.number().int().min(1).max(120),
    billedAt: z.coerce.date().optional(),
    principalMinor: NonNegativeMinorSchema.optional(),
    interestMinor: NonNegativeMinorSchema.optional(),
    principalTransactionId: TransactionIdSchema.optional(),
    interestTransactionId: TransactionIdSchema.optional(),
    notes: z.string().trim().max(500).optional()
  })
  .superRefine((value, context) => {
    if (
      value.principalTransactionId !== undefined &&
      value.interestTransactionId !== undefined &&
      value.principalTransactionId === value.interestTransactionId
    ) {
      context.addIssue({
        code: "custom",
        path: ["interestTransactionId"],
        message: "Principal and interest must reference distinct transactions."
      });
    }
    if (value.principalTransactionId === undefined && value.principalMinor === undefined) {
      context.addIssue({
        code: "custom",
        path: ["principalMinor"],
        message: "Provide either principalTransactionId or principalMinor."
      });
    }
    if (
      value.principalTransactionId === undefined &&
      value.interestTransactionId === undefined &&
      value.billedAt === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["billedAt"],
        message: "billedAt is required when no posted transaction is linked."
      });
    }
    const principal = value.principalMinor ?? 0;
    const interest = value.interestMinor ?? 0;
    if (
      value.principalTransactionId === undefined &&
      value.interestTransactionId === undefined &&
      principal + interest < 1
    ) {
      context.addIssue({
        code: "custom",
        path: ["principalMinor"],
        message: "Installment total must be at least 1 paisa."
      });
    }
  });

export const UpdateEmiInstallmentSchema = z
  .object({
    billedAt: z.coerce.date().optional(),
    principalMinor: NonNegativeMinorSchema.optional(),
    interestMinor: NonNegativeMinorSchema.optional(),
    principalTransactionId: TransactionIdSchema.nullable().optional(),
    interestTransactionId: TransactionIdSchema.nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional()
  })
  .superRefine((value, context) => {
    if (!Object.values(value).some((field) => field !== undefined)) {
      context.addIssue({
        code: "custom",
        message: "At least one field must be provided to update an EMI installment."
      });
    }
    if (
      value.principalTransactionId !== undefined &&
      value.principalTransactionId !== null &&
      value.interestTransactionId !== undefined &&
      value.interestTransactionId !== null &&
      value.principalTransactionId === value.interestTransactionId
    ) {
      context.addIssue({
        code: "custom",
        path: ["interestTransactionId"],
        message: "Principal and interest must reference distinct transactions."
      });
    }
  });

export const EmiAccountSummarySchema = z.object({
  accountId: AccountIdSchema,
  accountName: z.string().min(1),
  /** Current ledger balance of the credit card account (typically negative for liability). */
  cardBalanceMinor: AccountBalanceMinorSchema,
  activePlansCount: z.number().int().min(0),
  completedPlansCount: z.number().int().min(0),
  /** Unbilled/remaining EMI principal tracked within this card's liability (not added to net worth). */
  remainingPrincipalMinor: NonNegativeMinorSchema,
  nextExpectedInstallment: NextExpectedEmiInstallmentSchema.nullable()
});

export const EmiSummarySchema = z.object({
  totalActivePlans: z.number().int().min(0),
  totalCompletedPlans: z.number().int().min(0),
  totalCancelledPlans: z.number().int().min(0),
  totalObservedInstallments: z.number().int().min(0),
  totalOriginalPrincipalMinor: NonNegativeMinorSchema,
  totalBilledPrincipalMinor: NonNegativeMinorSchema,
  totalBilledInterestMinor: NonNegativeMinorSchema,
  /** Remaining principal across active plans. Kept within card liability so TreasuryOps counts it once. */
  totalRemainingPrincipalMinor: NonNegativeMinorSchema,
  upcomingInstallmentsCount: z.number().int().min(0),
  nextExpectedTotalMinor: NonNegativeMinorSchema,
  byAccount: z.array(EmiAccountSummarySchema)
});

export const EmiMonthlySchedulePointSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  label: z.string().min(1),
  principalMinor: NonNegativeMinorSchema,
  interestMinor: NonNegativeMinorSchema,
  totalMinor: NonNegativeMinorSchema,
  installmentsCount: z.number().int().min(0)
});

export const EmiOverviewSummarySchema = z.object({
  totalActivePlans: z.number().int().min(0),
  totalCompletedPlans: z.number().int().min(0),
  totalCancelledPlans: z.number().int().min(0),
  totalObservedInstallments: z.number().int().min(0),
  totalOriginalPrincipalMinor: NonNegativeMinorSchema,
  totalBilledPrincipalMinor: NonNegativeMinorSchema,
  totalBilledInterestMinor: NonNegativeMinorSchema,
  totalRemainingPrincipalMinor: NonNegativeMinorSchema,
  upcomingInstallmentsCount: z.number().int().min(0),
  nextExpectedTotalMinor: NonNegativeMinorSchema,
  totalProjectedInterestMinor: NonNegativeMinorSchema,
  principalPaidPct: z.number().int().min(0).max(100),
  avgInterestRateBps: z.number().int().min(0).max(100_000).nullable()
});

export const EmiOverviewSchema = z.object({
  summary: EmiOverviewSummarySchema,
  byAccount: z.array(EmiAccountSummarySchema),
  monthlySchedule: z.array(EmiMonthlySchedulePointSchema),
  plans: z.array(EmiPlanSchema)
});

export const EmiInstallmentMutationResultSchema = z.object({
  plan: EmiPlanSchema,
  installment: EmiInstallmentSchema
});

export type EmiPlanId = z.infer<typeof EmiPlanIdSchema>;
export type EmiInstallmentId = z.infer<typeof EmiInstallmentIdSchema>;
export type EmiPlanStatus = z.infer<typeof EmiPlanStatusSchema>;
export type NextExpectedEmiInstallment = z.infer<typeof NextExpectedEmiInstallmentSchema>;
export type EmiPlan = z.infer<typeof EmiPlanSchema>;
export type EmiInstallment = z.infer<typeof EmiInstallmentSchema>;
export type EmiPlanDetail = z.infer<typeof EmiPlanDetailSchema>;
export type EmiPlanPage = z.infer<typeof EmiPlanPageSchema>;
export type ListEmiPlansQuery = z.infer<typeof ListEmiPlansQuerySchema>;
export type CreateEmiPlan = z.infer<typeof CreateEmiPlanSchema>;
export type UpdateEmiPlan = z.infer<typeof UpdateEmiPlanSchema>;
export type CreateEmiInstallment = z.infer<typeof CreateEmiInstallmentSchema>;
export type UpdateEmiInstallment = z.infer<typeof UpdateEmiInstallmentSchema>;
export type EmiAccountSummary = z.infer<typeof EmiAccountSummarySchema>;
export type EmiSummary = z.infer<typeof EmiSummarySchema>;
export type EmiMonthlySchedulePoint = z.infer<typeof EmiMonthlySchedulePointSchema>;
export type EmiOverviewSummary = z.infer<typeof EmiOverviewSummarySchema>;
export type EmiOverview = z.infer<typeof EmiOverviewSchema>;
export type EmiInstallmentMutationResult = z.infer<typeof EmiInstallmentMutationResultSchema>;
