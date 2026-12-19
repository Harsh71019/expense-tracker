import { Injectable } from "@nestjs/common";
import {
  EmiInstallmentSchema,
  EmiOverviewSchema,
  EmiPlanDetailSchema,
  EmiPlanPageSchema,
  EmiPlanSchema,
  EmiSummarySchema,
  sumMinorAmounts,
  type Account,
  type CreateEmiInstallment,
  type CreateEmiPlan,
  type EmiAccountSummary,
  type EmiInstallment,
  type EmiInstallmentId,
  type EmiInstallmentMutationResult,
  type EmiMonthlySchedulePoint,
  type EmiOverview,
  type EmiPlan,
  type EmiPlanDetail,
  type EmiPlanId,
  type EmiPlanPage,
  type EmiPlanStatus,
  type EmiSummary,
  type ListEmiPlansQuery,
  type Transaction,
  type TransactionId,
  type TransactionType,
  type UpdateEmiInstallment,
  type UpdateEmiPlan
} from "@treasury-ops/shared";

import { AccountRepository } from "../accounts/account.repository.js";
import { AuditRepository } from "../audit/audit.repository.js";
import type { DbTx } from "../common/db/db-txn.js";
import {
  EmiInstallmentOutOfRangeError,
  EmiTransactionAlreadyLinkedError,
  EmiTransactionIneligibleError,
  InvalidEmiAccountError
} from "../common/errors/emi.error.js";
import { EntityNotFoundError } from "../common/errors/entity-not-found.error.js";
import { addMonthsInIST, toISTMonth } from "../common/time/ist.js";
import { TransactionRepository } from "../transactions/transaction.repository.js";
import { computeEmiPlanMetrics, projectRemainingEmiSchedule } from "./emi-schedule.js";
import {
  EmiRepository,
  type EmiInstallmentRow,
  type EmiPlanRow,
  type UpdateEmiInstallmentRowInput,
  type UpdateEmiPlanRowInput
} from "./emi.repository.js";

@Injectable()
export class EmiService {
  constructor(
    private readonly emis: EmiRepository,
    private readonly accounts: AccountRepository,
    private readonly transactions: TransactionRepository,
    private readonly audit: AuditRepository
  ) {}

  async list(userId: string, query: ListEmiPlansQuery): Promise<EmiPlanPage> {
    const [page, allAccounts] = await Promise.all([
      this.emis.listPlans(userId, query),
      this.accounts.listAll(userId)
    ]);
    const accountById = new Map(allAccounts.map((account) => [account.id, account]));
    const planIds = page.items.map((row) => row.id);
    const installments = await this.emis.listInstallmentsForPlans(userId, planIds);
    const byPlan = groupInstallmentsByPlan(installments);

    const items = page.items.map((row) =>
      this.toEmiPlan(row, byPlan.get(row.id) ?? [], accountById.get(row.accountId))
    );

    return EmiPlanPageSchema.parse({
      items,
      pageInfo: {
        nextCursor: page.nextCursor ?? null,
        hasMore: page.hasMore,
        limit: query.limit
      }
    });
  }

  async get(userId: string, emiPlanId: EmiPlanId): Promise<EmiPlanDetail> {
    const planRow = await this.emis.findPlanById(userId, emiPlanId);
    if (planRow === null) {
      throw new EntityNotFoundError("EMI plan");
    }
    const [account, installmentRows] = await Promise.all([
      this.accounts.findById(userId, planRow.accountId),
      this.emis.listInstallmentsForPlan(userId, emiPlanId)
    ]);
    if (account === null) {
      throw new EntityNotFoundError("Account");
    }

    const transactionIds = collectLinkedTransactionIds(planRow, installmentRows);
    const linkedTxns =
      transactionIds.length > 0 ? await this.transactions.findByIds(userId, transactionIds) : [];
    const txnById = new Map(linkedTxns.map((txn) => [txn.id, txn]));

    const plan = this.toEmiPlan(planRow, installmentRows, account);
    const installments = installmentRows.map((row) => this.toEmiInstallment(row, txnById));

    return EmiPlanDetailSchema.parse({
      plan,
      account,
      purchaseTransaction:
        planRow.purchaseTransactionId !== null
          ? (txnById.get(planRow.purchaseTransactionId) ?? null)
          : null,
      conversionCreditTransaction:
        planRow.conversionCreditTransactionId !== null
          ? (txnById.get(planRow.conversionCreditTransactionId) ?? null)
          : null,
      installments,
      nextExpectedInstallment: plan.nextExpectedInstallment
    });
  }

  async getSummary(userId: string): Promise<EmiSummary> {
    const { summaryTotals, byAccount } = await this.buildAggregateState(userId);
    return EmiSummarySchema.parse({
      ...summaryTotals,
      byAccount
    });
  }

  async getOverview(userId: string): Promise<EmiOverview> {
    const { planRows, accountById, byPlan, plans, summaryTotals, byAccount } =
      await this.buildAggregateState(userId);

    // Build 12-month IST payoff runoff across all active plans
    const now = new Date();
    const monthBuckets = new Map<
      string,
      {
        label: string;
        principals: number[];
        interests: number[];
        installmentsCount: number;
      }
    >();
    const monthLabelFormatter = new Intl.DateTimeFormat("en-IN", {
      month: "short",
      year: "2-digit",
      timeZone: "Asia/Kolkata"
    });
    for (let offset = 0; offset < 12; offset += 1) {
      const targetDate = offset === 0 ? now : addMonthsInIST(now, offset);
      const monthKey = toISTMonth(targetDate);
      if (!monthBuckets.has(monthKey)) {
        monthBuckets.set(monthKey, {
          label: monthLabelFormatter.format(targetDate),
          principals: [],
          interests: [],
          installmentsCount: 0
        });
      }
    }

    const projectedInterests: number[] = [];
    for (const row of planRows) {
      if (row.status !== "active") continue;
      const projected = projectRemainingEmiSchedule(
        row,
        byPlan.get(row.id) ?? [],
        accountById.get(row.accountId)
      );
      for (const item of projected) {
        projectedInterests.push(item.interestMinor);
        const monthKey = toISTMonth(item.expectedDate);
        const bucket = monthBuckets.get(monthKey);
        if (bucket !== undefined) {
          bucket.principals.push(item.principalMinor);
          bucket.interests.push(item.interestMinor);
          bucket.installmentsCount += 1;
        }
      }
    }

    const monthlySchedule: EmiMonthlySchedulePoint[] = [...monthBuckets.entries()].map(
      ([month, bucket]) => {
        const principalMinor = sumMinorAmounts(bucket.principals);
        const interestMinor = sumMinorAmounts(bucket.interests);
        return {
          month,
          label: bucket.label,
          principalMinor,
          interestMinor,
          totalMinor: principalMinor + interestMinor,
          installmentsCount: bucket.installmentsCount
        };
      }
    );

    const activeRatedPlans = plans.filter(
      (plan) =>
        plan.status === "active" &&
        plan.interestRateBps !== null &&
        plan.remainingPrincipalMinor > 0
    );
    const totalRatedPrincipal = sumMinorAmounts(
      activeRatedPlans.map((plan) => plan.remainingPrincipalMinor)
    );
    const avgInterestRateBps =
      totalRatedPrincipal > 0
        ? Math.round(
            activeRatedPlans.reduce(
              (acc, plan) => acc + (plan.interestRateBps ?? 0) * plan.remainingPrincipalMinor,
              0
            ) / totalRatedPrincipal
          )
        : null;

    const principalPaidPct =
      summaryTotals.totalOriginalPrincipalMinor > 0
        ? Math.min(
            100,
            Math.round(
              (summaryTotals.totalBilledPrincipalMinor /
                summaryTotals.totalOriginalPrincipalMinor) *
                100
            )
          )
        : 0;

    const statusOrder: Record<EmiPlanStatus, number> = {
      active: 0,
      completed: 1,
      cancelled: 2
    };
    const sortedPlans = [...plans].sort((a, b) => {
      if (statusOrder[a.status] !== statusOrder[b.status]) {
        return statusOrder[a.status] - statusOrder[b.status];
      }
      if (b.remainingPrincipalMinor !== a.remainingPrincipalMinor) {
        return b.remainingPrincipalMinor - a.remainingPrincipalMinor;
      }
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    return EmiOverviewSchema.parse({
      summary: {
        ...summaryTotals,
        totalProjectedInterestMinor: sumMinorAmounts(projectedInterests),
        principalPaidPct,
        avgInterestRateBps
      },
      byAccount,
      monthlySchedule,
      plans: sortedPlans
    });
  }

  private async buildAggregateState(userId: string): Promise<{
    planRows: readonly EmiPlanRow[];
    accountById: Map<string, Account>;
    byPlan: Map<string, EmiInstallmentRow[]>;
    plans: EmiPlan[];
    byAccount: EmiAccountSummary[];
    summaryTotals: Omit<EmiSummary, "byAccount">;
  }> {
    const [planRows, allAccounts] = await Promise.all([
      this.emis.listAllPlans(userId),
      this.accounts.listAll(userId)
    ]);
    const accountById = new Map(allAccounts.map((account) => [account.id, account]));
    const installments = await this.emis.listInstallmentsForPlans(
      userId,
      planRows.map((row) => row.id)
    );
    const byPlan = groupInstallmentsByPlan(installments);
    const plans = planRows.map((row) =>
      this.toEmiPlan(row, byPlan.get(row.id) ?? [], accountById.get(row.accountId))
    );

    let totalActivePlans = 0;
    let totalCompletedPlans = 0;
    let totalCancelledPlans = 0;
    let upcomingInstallmentsCount = 0;

    const accountBuckets = new Map<
      string,
      {
        account: Account;
        activePlansCount: number;
        completedPlansCount: number;
        remainingPrincipals: number[];
        nextExpectedInstallment: EmiPlan["nextExpectedInstallment"];
      }
    >();

    for (const plan of plans) {
      if (plan.status === "active") totalActivePlans += 1;
      else if (plan.status === "completed") totalCompletedPlans += 1;
      else totalCancelledPlans += 1;

      if (plan.nextExpectedInstallment !== null) {
        upcomingInstallmentsCount += 1;
      }

      const account = accountById.get(plan.accountId);
      if (account === undefined) continue;

      let bucket = accountBuckets.get(account.id);
      if (bucket === undefined) {
        bucket = {
          account,
          activePlansCount: 0,
          completedPlansCount: 0,
          remainingPrincipals: [],
          nextExpectedInstallment: null
        };
        accountBuckets.set(account.id, bucket);
      }

      if (plan.status === "active") {
        bucket.activePlansCount += 1;
        bucket.remainingPrincipals.push(plan.remainingPrincipalMinor);
      } else if (plan.status === "completed") {
        bucket.completedPlansCount += 1;
      }

      if (plan.nextExpectedInstallment !== null) {
        const candidate = plan.nextExpectedInstallment;
        const current = bucket.nextExpectedInstallment;
        if (current === null) {
          bucket.nextExpectedInstallment = candidate;
        } else if (
          candidate.expectedDate !== null &&
          (current.expectedDate === null ||
            candidate.expectedDate.getTime() < current.expectedDate.getTime())
        ) {
          bucket.nextExpectedInstallment = candidate;
        }
      }
    }

    const byAccount: EmiAccountSummary[] = [...accountBuckets.values()]
      .map((bucket) => ({
        accountId: bucket.account.id,
        accountName: bucket.account.name,
        cardBalanceMinor: bucket.account.balanceMinor,
        activePlansCount: bucket.activePlansCount,
        completedPlansCount: bucket.completedPlansCount,
        remainingPrincipalMinor: sumMinorAmounts(bucket.remainingPrincipals),
        nextExpectedInstallment: bucket.nextExpectedInstallment
      }))
      .sort((a, b) => b.remainingPrincipalMinor - a.remainingPrincipalMinor);

    return {
      planRows,
      accountById,
      byPlan,
      plans,
      byAccount,
      summaryTotals: {
        totalActivePlans,
        totalCompletedPlans,
        totalCancelledPlans,
        totalObservedInstallments: installments.length,
        totalOriginalPrincipalMinor: sumMinorAmounts(plans.map((p) => p.originalPrincipalMinor)),
        totalBilledPrincipalMinor: sumMinorAmounts(plans.map((p) => p.billedPrincipalMinor)),
        totalBilledInterestMinor: sumMinorAmounts(plans.map((p) => p.billedInterestMinor)),
        totalRemainingPrincipalMinor: sumMinorAmounts(plans.map((p) => p.remainingPrincipalMinor)),
        upcomingInstallmentsCount,
        nextExpectedTotalMinor: sumMinorAmounts(
          plans.map((p) => p.nextExpectedInstallment?.expectedTotalMinor ?? 0)
        )
      }
    };
  }

  async createInTx(userId: string, input: CreateEmiPlan, tx: DbTx): Promise<EmiPlan> {
    const account = await this.accounts.findActiveById(userId, input.accountId, tx);
    if (account === null) {
      throw new EntityNotFoundError("Account");
    }
    if (account.type !== "credit_card") {
      throw new InvalidEmiAccountError();
    }

    if (
      input.purchaseTransactionId !== undefined &&
      input.conversionCreditTransactionId !== undefined &&
      input.purchaseTransactionId === input.conversionCreditTransactionId
    ) {
      throw new EmiTransactionIneligibleError(
        "Purchase transaction and conversion credit transaction must be distinct."
      );
    }

    if (input.purchaseTransactionId !== undefined) {
      await this.assertEligibleTransaction(
        userId,
        input.accountId,
        input.purchaseTransactionId,
        "expense",
        {},
        tx
      );
    }
    if (input.conversionCreditTransactionId !== undefined) {
      await this.assertEligibleTransaction(
        userId,
        input.accountId,
        input.conversionCreditTransactionId,
        "income",
        {},
        tx
      );
    }

    const now = new Date();
    const row = await this.emis.insertPlan(
      userId,
      {
        accountId: input.accountId,
        name: input.name,
        merchantName: input.merchantName ?? null,
        originalPrincipalMinor: input.originalPrincipalMinor,
        totalInstallments: input.totalInstallments,
        interestRateBps: input.interestRateBps ?? null,
        expectedMonthlyPrincipalMinor: input.expectedMonthlyPrincipalMinor ?? null,
        expectedMonthlyInterestMinor: input.expectedMonthlyInterestMinor ?? null,
        startDate: input.startDate,
        firstInstallmentDate: input.firstInstallmentDate ?? null,
        billingDay: input.billingDay ?? null,
        status: input.status,
        purchaseTransactionId: input.purchaseTransactionId ?? null,
        conversionCreditTransactionId: input.conversionCreditTransactionId ?? null,
        notes: input.notes ?? null,
        now
      },
      tx
    );

    await this.audit.record(userId, "emi_plan.create", row.id, tx, {
      accountId: row.accountId,
      originalPrincipalMinor: row.originalPrincipalMinor,
      totalInstallments: row.totalInstallments,
      status: row.status
    });

    return this.toEmiPlan(row, [], account);
  }

  async updateInTx(
    userId: string,
    emiPlanId: EmiPlanId,
    patch: UpdateEmiPlan,
    tx: DbTx
  ): Promise<EmiPlan> {
    const existing = await this.emis.findPlanByIdForUpdate(userId, emiPlanId, tx);
    if (existing === null) {
      throw new EntityNotFoundError("EMI plan");
    }

    const [account, installments] = await Promise.all([
      this.accounts.findById(userId, existing.accountId, tx),
      this.emis.listInstallmentsForPlan(userId, emiPlanId, tx)
    ]);
    if (account === null) {
      throw new EntityNotFoundError("Account");
    }

    const nextPurchaseId =
      patch.purchaseTransactionId !== undefined
        ? patch.purchaseTransactionId
        : existing.purchaseTransactionId;
    const nextConversionId =
      patch.conversionCreditTransactionId !== undefined
        ? patch.conversionCreditTransactionId
        : existing.conversionCreditTransactionId;

    if (
      nextPurchaseId !== null &&
      nextConversionId !== null &&
      nextPurchaseId === nextConversionId
    ) {
      throw new EmiTransactionIneligibleError(
        "Purchase transaction and conversion credit transaction must be distinct."
      );
    }

    if (
      patch.purchaseTransactionId !== undefined &&
      patch.purchaseTransactionId !== null &&
      patch.purchaseTransactionId !== existing.purchaseTransactionId
    ) {
      await this.assertEligibleTransaction(
        userId,
        existing.accountId,
        patch.purchaseTransactionId,
        "expense",
        { planId: emiPlanId },
        tx
      );
    }

    if (
      patch.conversionCreditTransactionId !== undefined &&
      patch.conversionCreditTransactionId !== null &&
      patch.conversionCreditTransactionId !== existing.conversionCreditTransactionId
    ) {
      await this.assertEligibleTransaction(
        userId,
        existing.accountId,
        patch.conversionCreditTransactionId,
        "income",
        { planId: emiPlanId },
        tx
      );
    }

    if (patch.totalInstallments !== undefined) {
      const maxObserved = installments.reduce(
        (max, item) => Math.max(max, item.installmentNumber),
        0
      );
      if (patch.totalInstallments < maxObserved) {
        throw new EmiInstallmentOutOfRangeError(maxObserved, patch.totalInstallments);
      }
    }

    const rowPatch: UpdateEmiPlanRowInput = {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.merchantName !== undefined ? { merchantName: patch.merchantName } : {}),
      ...(patch.originalPrincipalMinor !== undefined
        ? { originalPrincipalMinor: patch.originalPrincipalMinor }
        : {}),
      ...(patch.totalInstallments !== undefined
        ? { totalInstallments: patch.totalInstallments }
        : {}),
      ...(patch.interestRateBps !== undefined ? { interestRateBps: patch.interestRateBps } : {}),
      ...(patch.expectedMonthlyPrincipalMinor !== undefined
        ? { expectedMonthlyPrincipalMinor: patch.expectedMonthlyPrincipalMinor }
        : {}),
      ...(patch.expectedMonthlyInterestMinor !== undefined
        ? { expectedMonthlyInterestMinor: patch.expectedMonthlyInterestMinor }
        : {}),
      ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
      ...(patch.firstInstallmentDate !== undefined
        ? { firstInstallmentDate: patch.firstInstallmentDate }
        : {}),
      ...(patch.billingDay !== undefined ? { billingDay: patch.billingDay } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.purchaseTransactionId !== undefined
        ? { purchaseTransactionId: patch.purchaseTransactionId }
        : {}),
      ...(patch.conversionCreditTransactionId !== undefined
        ? { conversionCreditTransactionId: patch.conversionCreditTransactionId }
        : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      updatedAt: new Date()
    };

    const updated = await this.emis.updatePlan(userId, emiPlanId, rowPatch, tx);
    if (updated === null) {
      throw new EntityNotFoundError("EMI plan");
    }

    await this.audit.record(userId, "emi_plan.update", emiPlanId, tx, {
      status: updated.status
    });

    return this.toEmiPlan(updated, installments, account);
  }

  async recordInstallmentInTx(
    userId: string,
    emiPlanId: EmiPlanId,
    input: CreateEmiInstallment,
    tx: DbTx
  ): Promise<EmiInstallmentMutationResult> {
    const planRow = await this.emis.findPlanByIdForUpdate(userId, emiPlanId, tx);
    if (planRow === null) {
      throw new EntityNotFoundError("EMI plan");
    }
    if (input.installmentNumber > planRow.totalInstallments) {
      throw new EmiInstallmentOutOfRangeError(input.installmentNumber, planRow.totalInstallments);
    }

    const account = await this.accounts.findById(userId, planRow.accountId, tx);
    if (account === null) {
      throw new EntityNotFoundError("Account");
    }

    if (
      input.principalTransactionId !== undefined &&
      input.interestTransactionId !== undefined &&
      input.principalTransactionId === input.interestTransactionId
    ) {
      throw new EmiTransactionIneligibleError(
        "Principal and interest transactions must be distinct."
      );
    }

    const principalTxn =
      input.principalTransactionId !== undefined
        ? await this.assertEligibleTransaction(
            userId,
            planRow.accountId,
            input.principalTransactionId,
            "expense",
            {},
            tx
          )
        : null;

    const interestTxn =
      input.interestTransactionId !== undefined
        ? await this.assertEligibleTransaction(
            userId,
            planRow.accountId,
            input.interestTransactionId,
            "expense",
            {},
            tx
          )
        : null;

    const principalMinor = input.principalMinor ?? principalTxn?.amountMinor ?? 0;
    const interestMinor = input.interestMinor ?? interestTxn?.amountMinor ?? 0;
    if (principalMinor + interestMinor < 1) {
      throw new EmiTransactionIneligibleError("Installment total must be at least 1 paisa.");
    }

    const billedAt =
      input.billedAt ?? principalTxn?.occurredAt ?? interestTxn?.occurredAt ?? new Date();
    const now = new Date();

    const inserted = await this.emis.insertInstallment(
      userId,
      {
        emiPlanId,
        installmentNumber: input.installmentNumber,
        billedAt,
        principalMinor,
        interestMinor,
        principalTransactionId: input.principalTransactionId ?? null,
        interestTransactionId: input.interestTransactionId ?? null,
        notes: input.notes ?? null,
        now
      },
      tx
    );

    const installments = await this.emis.listInstallmentsForPlan(userId, emiPlanId, tx);
    const updatedPlanRow = await this.syncPlanStatusAfterInstallmentChange(
      userId,
      planRow,
      installments,
      now,
      tx
    );

    await this.audit.record(userId, "emi_installment.create", inserted.id, tx, {
      emiPlanId,
      installmentNumber: inserted.installmentNumber,
      principalMinor: inserted.principalMinor,
      interestMinor: inserted.interestMinor,
      principalTransactionId: inserted.principalTransactionId,
      interestTransactionId: inserted.interestTransactionId
    });

    const txnMap = new Map<string, Transaction>();
    if (principalTxn !== null) txnMap.set(principalTxn.id, principalTxn);
    if (interestTxn !== null) txnMap.set(interestTxn.id, interestTxn);

    return {
      plan: this.toEmiPlan(updatedPlanRow, installments, account),
      installment: this.toEmiInstallment(inserted, txnMap)
    };
  }

  async updateInstallmentInTx(
    userId: string,
    emiPlanId: EmiPlanId,
    installmentId: EmiInstallmentId,
    patch: UpdateEmiInstallment,
    tx: DbTx
  ): Promise<EmiInstallmentMutationResult> {
    const planRow = await this.emis.findPlanByIdForUpdate(userId, emiPlanId, tx);
    if (planRow === null) {
      throw new EntityNotFoundError("EMI plan");
    }
    const existing = await this.emis.findInstallmentById(userId, emiPlanId, installmentId, tx);
    if (existing === null) {
      throw new EntityNotFoundError("EMI installment");
    }
    const account = await this.accounts.findById(userId, planRow.accountId, tx);
    if (account === null) {
      throw new EntityNotFoundError("Account");
    }

    const nextPrincipalTxnId =
      patch.principalTransactionId !== undefined
        ? patch.principalTransactionId
        : existing.principalTransactionId;
    const nextInterestTxnId =
      patch.interestTransactionId !== undefined
        ? patch.interestTransactionId
        : existing.interestTransactionId;

    if (
      nextPrincipalTxnId !== null &&
      nextInterestTxnId !== null &&
      nextPrincipalTxnId === nextInterestTxnId
    ) {
      throw new EmiTransactionIneligibleError(
        "Principal and interest must reference distinct transactions."
      );
    }

    let principalTxn: Transaction | null = null;
    if (nextPrincipalTxnId !== null) {
      if (nextPrincipalTxnId !== existing.principalTransactionId) {
        principalTxn = await this.assertEligibleTransaction(
          userId,
          planRow.accountId,
          nextPrincipalTxnId,
          "expense",
          { installmentId },
          tx
        );
      } else {
        principalTxn = await this.transactions.findById(userId, nextPrincipalTxnId, tx);
      }
    }

    let interestTxn: Transaction | null = null;
    if (nextInterestTxnId !== null) {
      if (nextInterestTxnId !== existing.interestTransactionId) {
        interestTxn = await this.assertEligibleTransaction(
          userId,
          planRow.accountId,
          nextInterestTxnId,
          "expense",
          { installmentId },
          tx
        );
      } else {
        interestTxn = await this.transactions.findById(userId, nextInterestTxnId, tx);
      }
    }

    const nextPrincipalMinor =
      patch.principalMinor ??
      (patch.principalTransactionId !== undefined && principalTxn !== null
        ? principalTxn.amountMinor
        : existing.principalMinor);
    const nextInterestMinor =
      patch.interestMinor ??
      (patch.interestTransactionId !== undefined && interestTxn !== null
        ? interestTxn.amountMinor
        : existing.interestMinor);

    if (nextPrincipalMinor + nextInterestMinor < 1) {
      throw new EmiTransactionIneligibleError("Installment total must be at least 1 paisa.");
    }

    const now = new Date();
    const rowPatch: UpdateEmiInstallmentRowInput = {
      ...(patch.billedAt !== undefined ? { billedAt: patch.billedAt } : {}),
      principalMinor: nextPrincipalMinor,
      interestMinor: nextInterestMinor,
      ...(patch.principalTransactionId !== undefined
        ? { principalTransactionId: patch.principalTransactionId }
        : {}),
      ...(patch.interestTransactionId !== undefined
        ? { interestTransactionId: patch.interestTransactionId }
        : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      updatedAt: now
    };

    const updated = await this.emis.updateInstallment(
      userId,
      emiPlanId,
      installmentId,
      rowPatch,
      tx
    );
    if (updated === null) {
      throw new EntityNotFoundError("EMI installment");
    }

    const installments = await this.emis.listInstallmentsForPlan(userId, emiPlanId, tx);
    const updatedPlanRow = await this.syncPlanStatusAfterInstallmentChange(
      userId,
      planRow,
      installments,
      now,
      tx
    );

    await this.audit.record(userId, "emi_installment.update", installmentId, tx, {
      emiPlanId,
      principalMinor: updated.principalMinor,
      interestMinor: updated.interestMinor
    });

    const txnMap = new Map<string, Transaction>();
    if (principalTxn !== null) txnMap.set(principalTxn.id, principalTxn);
    if (interestTxn !== null) txnMap.set(interestTxn.id, interestTxn);

    return {
      plan: this.toEmiPlan(updatedPlanRow, installments, account),
      installment: this.toEmiInstallment(updated, txnMap)
    };
  }

  async deleteInstallmentInTx(
    userId: string,
    emiPlanId: EmiPlanId,
    installmentId: EmiInstallmentId,
    tx: DbTx
  ): Promise<EmiPlan> {
    const planRow = await this.emis.findPlanByIdForUpdate(userId, emiPlanId, tx);
    if (planRow === null) {
      throw new EntityNotFoundError("EMI plan");
    }
    const deleted = await this.emis.deleteInstallment(userId, emiPlanId, installmentId, tx);
    if (deleted === null) {
      throw new EntityNotFoundError("EMI installment");
    }
    const account = await this.accounts.findById(userId, planRow.accountId, tx);
    if (account === null) {
      throw new EntityNotFoundError("Account");
    }

    const now = new Date();
    const installments = await this.emis.listInstallmentsForPlan(userId, emiPlanId, tx);
    const updatedPlanRow = await this.syncPlanStatusAfterInstallmentChange(
      userId,
      planRow,
      installments,
      now,
      tx
    );

    await this.audit.record(userId, "emi_installment.delete", installmentId, tx, {
      emiPlanId,
      installmentNumber: deleted.installmentNumber
    });

    return this.toEmiPlan(updatedPlanRow, installments, account);
  }

  private async syncPlanStatusAfterInstallmentChange(
    userId: string,
    planRow: EmiPlanRow,
    installments: readonly EmiInstallmentRow[],
    now: Date,
    tx: DbTx
  ): Promise<EmiPlanRow> {
    if (planRow.status === "cancelled") {
      return planRow;
    }

    const billedPrincipalMinor = sumMinorAmounts(installments.map((item) => item.principalMinor));
    const isComplete =
      installments.length >= planRow.totalInstallments ||
      billedPrincipalMinor >= planRow.originalPrincipalMinor;

    const targetStatus: EmiPlanStatus = isComplete ? "completed" : "active";
    if (targetStatus === planRow.status) {
      return planRow;
    }

    const updated = await this.emis.updatePlan(
      userId,
      planRow.id,
      { status: targetStatus, updatedAt: now },
      tx
    );
    return updated ?? planRow;
  }

  private async assertEligibleTransaction(
    userId: string,
    accountId: string,
    transactionId: TransactionId,
    expectedType: TransactionType,
    exclude: Readonly<{ planId?: EmiPlanId; installmentId?: EmiInstallmentId }>,
    tx: DbTx
  ): Promise<Transaction> {
    const txn = await this.transactions.findById(userId, transactionId, tx);
    if (txn === null) {
      throw new EntityNotFoundError("Transaction");
    }
    if (txn.accountId !== accountId) {
      throw new EmiTransactionIneligibleError(
        "Linked transaction must belong to the same credit-card account as the EMI plan."
      );
    }
    if (txn.status !== "posted") {
      throw new EmiTransactionIneligibleError(
        "Only posted (non-reversed) transactions can be linked to an EMI plan."
      );
    }
    if (txn.type !== expectedType) {
      throw new EmiTransactionIneligibleError(
        expectedType === "income"
          ? "Conversion credit must be a credit (income) transaction on the card."
          : "Linked purchase, principal, and interest entries must be debit (expense) transactions on the card."
      );
    }
    const alreadyLinked = await this.emis.isTransactionLinked(userId, transactionId, exclude, tx);
    if (alreadyLinked) {
      throw new EmiTransactionAlreadyLinkedError();
    }
    return txn;
  }

  private toEmiPlan(
    row: EmiPlanRow,
    installments: readonly EmiInstallmentRow[],
    account?: Account
  ): EmiPlan {
    const metrics = computeEmiPlanMetrics(row, installments, account);
    return EmiPlanSchema.parse({
      id: row.id,
      userId: row.userId,
      accountId: row.accountId,
      ...(account !== undefined ? { accountName: account.name } : {}),
      name: row.name,
      merchantName: row.merchantName,
      originalPrincipalMinor: row.originalPrincipalMinor,
      totalInstallments: row.totalInstallments,
      interestRateBps: row.interestRateBps,
      expectedMonthlyPrincipalMinor: row.expectedMonthlyPrincipalMinor,
      expectedMonthlyInterestMinor: row.expectedMonthlyInterestMinor,
      startDate: row.startDate,
      firstInstallmentDate: row.firstInstallmentDate,
      billingDay: row.billingDay,
      status: row.status,
      purchaseTransactionId: row.purchaseTransactionId,
      conversionCreditTransactionId: row.conversionCreditTransactionId,
      notes: row.notes,
      observedInstallmentsCount: metrics.observedInstallmentsCount,
      remainingInstallmentsCount: metrics.remainingInstallmentsCount,
      billedPrincipalMinor: metrics.billedPrincipalMinor,
      billedInterestMinor: metrics.billedInterestMinor,
      remainingPrincipalMinor: metrics.remainingPrincipalMinor,
      nextExpectedInstallment: metrics.nextExpectedInstallment,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    });
  }

  private toEmiInstallment(
    row: EmiInstallmentRow,
    txnById: ReadonlyMap<string, Transaction>
  ): EmiInstallment {
    return EmiInstallmentSchema.parse({
      id: row.id,
      userId: row.userId,
      emiPlanId: row.emiPlanId,
      installmentNumber: row.installmentNumber,
      billedAt: row.billedAt,
      principalMinor: row.principalMinor,
      interestMinor: row.interestMinor,
      totalMinor: row.principalMinor + row.interestMinor,
      principalTransactionId: row.principalTransactionId,
      interestTransactionId: row.interestTransactionId,
      principalTransaction:
        row.principalTransactionId !== null
          ? (txnById.get(row.principalTransactionId) ?? null)
          : null,
      interestTransaction:
        row.interestTransactionId !== null
          ? (txnById.get(row.interestTransactionId) ?? null)
          : null,
      notes: row.notes,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    });
  }
}

function groupInstallmentsByPlan(
  installments: readonly EmiInstallmentRow[]
): Map<string, EmiInstallmentRow[]> {
  const map = new Map<string, EmiInstallmentRow[]>();
  for (const row of installments) {
    const existing = map.get(row.emiPlanId);
    if (existing !== undefined) {
      existing.push(row);
    } else {
      map.set(row.emiPlanId, [row]);
    }
  }
  return map;
}

function collectLinkedTransactionIds(
  plan: EmiPlanRow,
  installments: readonly EmiInstallmentRow[]
): TransactionId[] {
  const ids = new Set<TransactionId>();
  if (plan.purchaseTransactionId !== null) ids.add(plan.purchaseTransactionId);
  if (plan.conversionCreditTransactionId !== null) ids.add(plan.conversionCreditTransactionId);
  for (const row of installments) {
    if (row.principalTransactionId !== null) ids.add(row.principalTransactionId);
    if (row.interestTransactionId !== null) ids.add(row.interestTransactionId);
  }
  return [...ids];
}
