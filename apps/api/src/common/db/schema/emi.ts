import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";

import { user } from "../auth-schema.js";
import { accounts } from "./account.js";
import { emiPlanStatusEnum } from "./enums.js";
import { transactions } from "./transaction.js";

/**
 * Credit-card EMI plans. Remaining principal is derived on read from
 * `originalPrincipalMinor - sum(emi_installments.principalMinor)` so it cannot
 * drift from linked installment history. Remaining EMI principal stays within
 * the card account's liability (not added separately to net worth).
 */
export const emiPlans = pgTable(
  "emi_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id),
    name: text("name").notNull(),
    merchantName: text("merchant_name"),
    originalPrincipalMinor: bigint("original_principal_minor", { mode: "number" }).notNull(),
    totalInstallments: integer("total_installments").notNull(),
    interestRateBps: integer("interest_rate_bps"),
    expectedMonthlyPrincipalMinor: bigint("expected_monthly_principal_minor", { mode: "number" }),
    expectedMonthlyInterestMinor: bigint("expected_monthly_interest_minor", { mode: "number" }),
    startDate: timestamp("start_date", { withTimezone: true }).notNull(),
    firstInstallmentDate: timestamp("first_installment_date", { withTimezone: true }),
    billingDay: integer("billing_day"),
    status: emiPlanStatusEnum("status").notNull().default("active"),
    purchaseTransactionId: uuid("purchase_transaction_id").references(() => transactions.id),
    conversionCreditTransactionId: uuid("conversion_credit_transaction_id").references(
      () => transactions.id
    ),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull()
  },
  (table) => [
    check(
      "emi_plans_original_principal_safe_integer",
      sql`${table.originalPrincipalMinor} between 1 and ${sql.raw(String(Number.MAX_SAFE_INTEGER))}`
    ),
    check("emi_plans_total_installments_range", sql`${table.totalInstallments} between 1 and 120`),
    check(
      "emi_plans_interest_rate_bps_range",
      sql`${table.interestRateBps} IS NULL OR (${table.interestRateBps} between 0 and 100000)`
    ),
    check(
      "emi_plans_expected_monthly_principal_range",
      sql`${table.expectedMonthlyPrincipalMinor} IS NULL OR (${table.expectedMonthlyPrincipalMinor} between 1 and ${sql.raw(String(Number.MAX_SAFE_INTEGER))})`
    ),
    check(
      "emi_plans_expected_monthly_interest_range",
      sql`${table.expectedMonthlyInterestMinor} IS NULL OR (${table.expectedMonthlyInterestMinor} between 0 and ${sql.raw(String(Number.MAX_SAFE_INTEGER))})`
    ),
    check(
      "emi_plans_billing_day_range",
      sql`${table.billingDay} IS NULL OR (${table.billingDay} between 1 and 31)`
    ),
    check(
      "emi_plans_distinct_origin_transactions",
      sql`${table.purchaseTransactionId} IS NULL OR ${table.conversionCreditTransactionId} IS NULL OR ${table.purchaseTransactionId} <> ${table.conversionCreditTransactionId}`
    ),
    index("emi_plans_user_created_cursor").on(
      table.userId,
      table.createdAt.desc(),
      table.id.desc()
    ),
    index("emi_plans_user_account_status").on(table.userId, table.accountId, table.status),
    uniqueIndex("emi_plans_purchase_txn_unique")
      .on(table.purchaseTransactionId)
      .where(sql`${table.purchaseTransactionId} IS NOT NULL`),
    uniqueIndex("emi_plans_conversion_credit_txn_unique")
      .on(table.conversionCreditTransactionId)
      .where(sql`${table.conversionCreditTransactionId} IS NOT NULL`)
  ]
);

/**
 * Observed/billed installments for an EMI plan, linked to posted principal and
 * optional interest transactions on the same credit card account.
 */
export const emiInstallments = pgTable(
  "emi_installments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    emiPlanId: uuid("emi_plan_id")
      .notNull()
      .references(() => emiPlans.id, { onDelete: "cascade" }),
    installmentNumber: integer("installment_number").notNull(),
    billedAt: timestamp("billed_at", { withTimezone: true }).notNull(),
    principalMinor: bigint("principal_minor", { mode: "number" }).notNull(),
    interestMinor: bigint("interest_minor", { mode: "number" }).notNull().default(0),
    principalTransactionId: uuid("principal_transaction_id").references(() => transactions.id),
    interestTransactionId: uuid("interest_transaction_id").references(() => transactions.id),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull()
  },
  (table) => [
    uniqueIndex("emi_installments_plan_number_unique").on(table.emiPlanId, table.installmentNumber),
    index("emi_installments_user_plan_number").on(
      table.userId,
      table.emiPlanId,
      table.installmentNumber.asc()
    ),
    uniqueIndex("emi_installments_principal_txn_unique")
      .on(table.principalTransactionId)
      .where(sql`${table.principalTransactionId} IS NOT NULL`),
    uniqueIndex("emi_installments_interest_txn_unique")
      .on(table.interestTransactionId)
      .where(sql`${table.interestTransactionId} IS NOT NULL`),
    check("emi_installments_number_range", sql`${table.installmentNumber} between 1 and 120`),
    check(
      "emi_installments_principal_safe_integer",
      sql`${table.principalMinor} between 0 and ${sql.raw(String(Number.MAX_SAFE_INTEGER))}`
    ),
    check(
      "emi_installments_interest_safe_integer",
      sql`${table.interestMinor} between 0 and ${sql.raw(String(Number.MAX_SAFE_INTEGER))}`
    ),
    check(
      "emi_installments_total_positive",
      sql`(${table.principalMinor} + ${table.interestMinor}) >= 1`
    ),
    check(
      "emi_installments_distinct_transactions",
      sql`${table.principalTransactionId} IS NULL OR ${table.interestTransactionId} IS NULL OR ${table.principalTransactionId} <> ${table.interestTransactionId}`
    )
  ]
);
