import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, lt, or } from "drizzle-orm";
import type {
  AccountId,
  EmiInstallmentId,
  EmiPlanId,
  EmiPlanStatus,
  ListEmiPlansQuery,
  TransactionId
} from "@treasury-ops/shared";
import { z } from "zod";

import { DATABASE_CONNECTION, type DrizzleDb } from "../common/db/db.module.js";
import type { DbTx } from "../common/db/db-txn.js";
import { isUniqueViolation, postgresConstraint } from "../common/db/postgres-error.js";
import { emiInstallments, emiPlans } from "../common/db/schema/index.js";
import {
  DuplicateEmiInstallmentError,
  EmiTransactionAlreadyLinkedError
} from "../common/errors/emi.error.js";
import { decodeCursorPayload, encodeCursorPayload } from "../common/pagination/cursor.js";

const EmiPlanCursorSchema = z.object({
  createdAt: z.iso.datetime(),
  id: z.string().uuid()
});

export type EmiPlanRow = typeof emiPlans.$inferSelect;
export type EmiInstallmentRow = typeof emiInstallments.$inferSelect;

export type InsertEmiPlanInput = Readonly<{
  accountId: AccountId;
  name: string;
  merchantName: string | null;
  originalPrincipalMinor: number;
  totalInstallments: number;
  interestRateBps: number | null;
  expectedMonthlyPrincipalMinor: number | null;
  expectedMonthlyInterestMinor: number | null;
  startDate: Date;
  firstInstallmentDate: Date | null;
  billingDay: number | null;
  status: EmiPlanStatus;
  purchaseTransactionId: TransactionId | null;
  conversionCreditTransactionId: TransactionId | null;
  notes: string | null;
  now: Date;
}>;

export type UpdateEmiPlanRowInput = Readonly<{
  name?: string;
  merchantName?: string | null;
  originalPrincipalMinor?: number;
  totalInstallments?: number;
  interestRateBps?: number | null;
  expectedMonthlyPrincipalMinor?: number | null;
  expectedMonthlyInterestMinor?: number | null;
  startDate?: Date;
  firstInstallmentDate?: Date | null;
  billingDay?: number | null;
  status?: EmiPlanStatus;
  purchaseTransactionId?: TransactionId | null;
  conversionCreditTransactionId?: TransactionId | null;
  notes?: string | null;
  updatedAt: Date;
}>;

export type InsertEmiInstallmentInput = Readonly<{
  emiPlanId: EmiPlanId;
  installmentNumber: number;
  billedAt: Date;
  principalMinor: number;
  interestMinor: number;
  principalTransactionId: TransactionId | null;
  interestTransactionId: TransactionId | null;
  notes: string | null;
  now: Date;
}>;

export type UpdateEmiInstallmentRowInput = Readonly<{
  billedAt?: Date;
  principalMinor?: number;
  interestMinor?: number;
  principalTransactionId?: TransactionId | null;
  interestTransactionId?: TransactionId | null;
  notes?: string | null;
  updatedAt: Date;
}>;

export type EmiPlanRowPage = Readonly<{
  items: readonly EmiPlanRow[];
  nextCursor?: string;
  hasMore: boolean;
}>;

const LINKED_TXN_CONSTRAINTS = new Set([
  "emi_plans_purchase_txn_unique",
  "emi_plans_conversion_credit_txn_unique",
  "emi_installments_principal_txn_unique",
  "emi_installments_interest_txn_unique"
]);

function mapUniqueViolation(error: unknown, installmentNumber?: number): never {
  if (isUniqueViolation(error)) {
    const constraint = postgresConstraint(error);
    if (constraint === "emi_installments_plan_number_unique" && installmentNumber !== undefined) {
      throw new DuplicateEmiInstallmentError(installmentNumber);
    }
    if (constraint !== undefined && LINKED_TXN_CONSTRAINTS.has(constraint)) {
      throw new EmiTransactionAlreadyLinkedError();
    }
  }
  throw error;
}

@Injectable()
export class EmiRepository {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb) {}

  async insertPlan(userId: string, input: InsertEmiPlanInput, tx: DbTx): Promise<EmiPlanRow> {
    try {
      const [row] = await tx
        .insert(emiPlans)
        .values({
          userId,
          accountId: input.accountId,
          name: input.name,
          merchantName: input.merchantName,
          originalPrincipalMinor: input.originalPrincipalMinor,
          totalInstallments: input.totalInstallments,
          interestRateBps: input.interestRateBps,
          expectedMonthlyPrincipalMinor: input.expectedMonthlyPrincipalMinor,
          expectedMonthlyInterestMinor: input.expectedMonthlyInterestMinor,
          startDate: input.startDate,
          firstInstallmentDate: input.firstInstallmentDate,
          billingDay: input.billingDay,
          status: input.status,
          purchaseTransactionId: input.purchaseTransactionId,
          conversionCreditTransactionId: input.conversionCreditTransactionId,
          notes: input.notes,
          createdAt: input.now,
          updatedAt: input.now
        })
        .returning();
      if (row === undefined) {
        throw new Error("Failed to insert EMI plan.");
      }
      return row;
    } catch (error) {
      return mapUniqueViolation(error);
    }
  }

  async findPlanById(userId: string, emiPlanId: EmiPlanId, tx?: DbTx): Promise<EmiPlanRow | null> {
    const executor = tx ?? this.db;
    const [row] = await executor
      .select()
      .from(emiPlans)
      .where(and(eq(emiPlans.userId, userId), eq(emiPlans.id, emiPlanId)))
      .limit(1);
    return row ?? null;
  }

  async findPlanByIdForUpdate(
    userId: string,
    emiPlanId: EmiPlanId,
    tx: DbTx
  ): Promise<EmiPlanRow | null> {
    const [row] = await tx
      .select()
      .from(emiPlans)
      .where(and(eq(emiPlans.userId, userId), eq(emiPlans.id, emiPlanId)))
      .for("update")
      .limit(1);
    return row ?? null;
  }

  async listPlans(userId: string, query: ListEmiPlansQuery): Promise<EmiPlanRowPage> {
    const conditions = [eq(emiPlans.userId, userId)];
    if (query.accountId !== undefined) {
      conditions.push(eq(emiPlans.accountId, query.accountId));
    }
    if (query.status !== undefined) {
      conditions.push(eq(emiPlans.status, query.status));
    }
    if (query.cursor !== undefined) {
      const decoded = decodeCursorPayload(query.cursor, EmiPlanCursorSchema);
      const cursorDate = new Date(decoded.createdAt);
      const cursorCondition = or(
        lt(emiPlans.createdAt, cursorDate),
        and(eq(emiPlans.createdAt, cursorDate), lt(emiPlans.id, decoded.id))
      );
      if (cursorCondition !== undefined) {
        conditions.push(cursorCondition);
      }
    }

    const rows = await this.db
      .select()
      .from(emiPlans)
      .where(and(...conditions))
      .orderBy(desc(emiPlans.createdAt), desc(emiPlans.id))
      .limit(query.limit + 1);

    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const last = items.at(-1);
    const nextCursor =
      hasMore && last !== undefined
        ? encodeCursorPayload({ createdAt: last.createdAt.toISOString(), id: last.id })
        : undefined;

    return nextCursor !== undefined ? { items, nextCursor, hasMore } : { items, hasMore };
  }

  async listAllPlans(userId: string, tx?: DbTx): Promise<readonly EmiPlanRow[]> {
    const executor = tx ?? this.db;
    return executor
      .select()
      .from(emiPlans)
      .where(eq(emiPlans.userId, userId))
      .orderBy(desc(emiPlans.createdAt), desc(emiPlans.id));
  }

  async updatePlan(
    userId: string,
    emiPlanId: EmiPlanId,
    patch: UpdateEmiPlanRowInput,
    tx: DbTx
  ): Promise<EmiPlanRow | null> {
    try {
      const [row] = await tx
        .update(emiPlans)
        .set(patch)
        .where(and(eq(emiPlans.userId, userId), eq(emiPlans.id, emiPlanId)))
        .returning();
      return row ?? null;
    } catch (error) {
      return mapUniqueViolation(error);
    }
  }

  async listInstallmentsForPlan(
    userId: string,
    emiPlanId: EmiPlanId,
    tx?: DbTx
  ): Promise<readonly EmiInstallmentRow[]> {
    const executor = tx ?? this.db;
    return executor
      .select()
      .from(emiInstallments)
      .where(and(eq(emiInstallments.userId, userId), eq(emiInstallments.emiPlanId, emiPlanId)))
      .orderBy(asc(emiInstallments.installmentNumber), asc(emiInstallments.billedAt));
  }

  async listInstallmentsForPlans(
    userId: string,
    emiPlanIds: readonly EmiPlanId[],
    tx?: DbTx
  ): Promise<readonly EmiInstallmentRow[]> {
    if (emiPlanIds.length === 0) return [];
    const executor = tx ?? this.db;
    return executor
      .select()
      .from(emiInstallments)
      .where(
        and(eq(emiInstallments.userId, userId), inArray(emiInstallments.emiPlanId, [...emiPlanIds]))
      )
      .orderBy(asc(emiInstallments.installmentNumber), asc(emiInstallments.billedAt));
  }

  async findInstallmentById(
    userId: string,
    emiPlanId: EmiPlanId,
    installmentId: EmiInstallmentId,
    tx?: DbTx
  ): Promise<EmiInstallmentRow | null> {
    const executor = tx ?? this.db;
    const [row] = await executor
      .select()
      .from(emiInstallments)
      .where(
        and(
          eq(emiInstallments.userId, userId),
          eq(emiInstallments.emiPlanId, emiPlanId),
          eq(emiInstallments.id, installmentId)
        )
      )
      .limit(1);
    return row ?? null;
  }

  async insertInstallment(
    userId: string,
    input: InsertEmiInstallmentInput,
    tx: DbTx
  ): Promise<EmiInstallmentRow> {
    try {
      const [row] = await tx
        .insert(emiInstallments)
        .values({
          userId,
          emiPlanId: input.emiPlanId,
          installmentNumber: input.installmentNumber,
          billedAt: input.billedAt,
          principalMinor: input.principalMinor,
          interestMinor: input.interestMinor,
          principalTransactionId: input.principalTransactionId,
          interestTransactionId: input.interestTransactionId,
          notes: input.notes,
          createdAt: input.now,
          updatedAt: input.now
        })
        .returning();
      if (row === undefined) {
        throw new Error("Failed to insert EMI installment.");
      }
      return row;
    } catch (error) {
      return mapUniqueViolation(error, input.installmentNumber);
    }
  }

  async updateInstallment(
    userId: string,
    emiPlanId: EmiPlanId,
    installmentId: EmiInstallmentId,
    patch: UpdateEmiInstallmentRowInput,
    tx: DbTx
  ): Promise<EmiInstallmentRow | null> {
    try {
      const [row] = await tx
        .update(emiInstallments)
        .set(patch)
        .where(
          and(
            eq(emiInstallments.userId, userId),
            eq(emiInstallments.emiPlanId, emiPlanId),
            eq(emiInstallments.id, installmentId)
          )
        )
        .returning();
      return row ?? null;
    } catch (error) {
      return mapUniqueViolation(error);
    }
  }

  async deleteInstallment(
    userId: string,
    emiPlanId: EmiPlanId,
    installmentId: EmiInstallmentId,
    tx: DbTx
  ): Promise<EmiInstallmentRow | null> {
    const [row] = await tx
      .delete(emiInstallments)
      .where(
        and(
          eq(emiInstallments.userId, userId),
          eq(emiInstallments.emiPlanId, emiPlanId),
          eq(emiInstallments.id, installmentId)
        )
      )
      .returning();
    return row ?? null;
  }

  async isTransactionLinked(
    userId: string,
    transactionId: TransactionId,
    exclude: Readonly<{ planId?: EmiPlanId; installmentId?: EmiInstallmentId }> = {},
    tx?: DbTx
  ): Promise<boolean> {
    const executor = tx ?? this.db;
    const planMatches = await executor
      .select({ id: emiPlans.id })
      .from(emiPlans)
      .where(
        and(
          eq(emiPlans.userId, userId),
          or(
            eq(emiPlans.purchaseTransactionId, transactionId),
            eq(emiPlans.conversionCreditTransactionId, transactionId)
          )
        )
      );
    if (planMatches.some((row) => row.id !== exclude.planId)) {
      return true;
    }

    const installmentMatches = await executor
      .select({ id: emiInstallments.id })
      .from(emiInstallments)
      .where(
        and(
          eq(emiInstallments.userId, userId),
          or(
            eq(emiInstallments.principalTransactionId, transactionId),
            eq(emiInstallments.interestTransactionId, transactionId)
          )
        )
      );
    return installmentMatches.some((row) => row.id !== exclude.installmentId);
  }
}
