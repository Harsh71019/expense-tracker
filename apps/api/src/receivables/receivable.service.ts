import { Inject, Injectable } from "@nestjs/common";
import {
  ReceivableSchema,
  ReceivablesOverviewSchema,
  sumMinorAmounts,
  type CreateReceivable,
  type CreateReceivableCorrection,
  type ListReceivableEventsQuery,
  type ListReceivablesQuery,
  type Receivable,
  type ReceivableAgingBucket,
  type ReceivableAgingBucketKey,
  type ReceivableCounterpartyBreakdown,
  type ReceivableEventPage,
  type ReceivableId,
  type ReceivableMutationResult,
  type ReceivablePage,
  type ReceivableSummary,
  type ReceivablesOverview,
  type RecordReceivableRepayment,
  type StoredReceivable,
  type UpdateReceivableMetadata
} from "@treasury-ops/shared";

import { AuditRepository } from "../audit/audit.repository.js";
import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import { withTxn } from "../common/db/db-txn.js";
import type { DbTx } from "../common/db/db-txn.js";
import { EntityNotFoundError } from "../common/errors/entity-not-found.error.js";
import { ReceivableTransactionAlreadyLinkedError } from "../common/errors/receivable-transaction-already-linked.error.js";
import { ReceivableTransactionIneligibleError } from "../common/errors/receivable-transaction-ineligible.error.js";
import { TransactionService } from "../transactions/transaction.service.js";
import {
  assertCorrectionWithinBounds,
  assertNotOverpaying,
  deriveReceivableStatus
} from "./receivable-policy.js";
import { ReceivableRepository, type ReceivableBalance } from "./receivable.repository.js";

@Injectable()
export class ReceivableService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb,
    private readonly receivables: ReceivableRepository,
    private readonly transactionsService: TransactionService,
    private readonly audit: AuditRepository
  ) {}

  create(userId: string, input: CreateReceivable): Promise<ReceivableMutationResult> {
    return withTxn(this.db, (tx) => this.createInTx(userId, input, tx));
  }

  async createInTx(
    userId: string,
    input: CreateReceivable,
    tx: DbTx,
    legacyAssetId?: string
  ): Promise<ReceivableMutationResult> {
    const stored = await this.receivables.create(userId, input, tx, legacyAssetId);

    let transactionId: string | undefined;
    let amountMinor: number;
    if (input.fundingMode === "lend_now") {
      const transaction = await this.transactionsService.createInTx(
        userId,
        {
          accountId: input.accountId,
          type: "expense",
          amountMinor: input.principalMinor,
          occurredAt: input.openedAt,
          description: input.description,
          tags: []
        },
        "manual",
        tx,
        { purpose: "receivable_principal" }
      );
      transactionId = transaction.id;
      amountMinor = input.principalMinor;
    } else {
      amountMinor = input.outstandingMinor;
    }

    const event = await this.receivables.insertEvent(
      userId,
      stored.id,
      { kind: "opening", amountMinor, occurredAt: input.openedAt, transactionId },
      tx
    );

    await this.audit.record(userId, "receivable.create", stored.id, tx, {
      fundingMode: input.fundingMode,
      eventId: event.id
    });

    const balance: ReceivableBalance = {
      outstandingMinor: amountMinor,
      confirmedRepaidMinor: 0,
      repaymentCount: 0,
      hasEffectiveOpening: true,
      hasAnyOpeningEver: true
    };
    return { receivable: toReceivable(stored, balance), event, transactionId };
  }

  getSummary(userId: string): Promise<ReceivableSummary> {
    return this.receivables.getSummary(userId);
  }

  async getOverview(userId: string, now = new Date()): Promise<ReceivablesOverview> {
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const [rows, repaidLast30d] = await Promise.all([
      this.receivables.listAllWithBalance(userId),
      this.receivables.repaidInPeriod(userId, thirtyDaysAgo, now)
    ]);

    const items = rows.map((row) => toReceivable(row, row));
    const nonCancelled = items.filter((item) => item.status !== "cancelled");
    const active = items.filter((item) => item.status === "active");
    const settled = items.filter((item) => item.status === "settled");
    const cancelled = items.filter((item) => item.status === "cancelled");
    const overdue = active.filter(
      (item) => item.dueAt !== undefined && item.dueAt.getTime() < now.getTime()
    );

    const totalOutstandingMinor = sumMinorAmounts(
      nonCancelled.map((item) => item.outstandingMinor)
    );
    const totalConfirmedRepaidMinor = sumMinorAmounts(
      nonCancelled.map((item) => item.confirmedRepaidMinor)
    );
    const totalOriginalPrincipalMinor = totalOutstandingMinor + totalConfirmedRepaidMinor;
    const recoveryRatePct =
      totalOriginalPrincipalMinor > 0
        ? Math.round((totalConfirmedRepaidMinor / totalOriginalPrincipalMinor) * 100)
        : 0;
    const overdueMinor = sumMinorAmounts(overdue.map((item) => item.outstandingMinor));

    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const agingSpecs: ReadonlyArray<{ bucket: ReceivableAgingBucketKey; label: string }> = [
      { bucket: "lt_30d", label: "< 30 days" },
      { bucket: "d30_90", label: "30–90 days" },
      { bucket: "gt_90d", label: "90+ days" }
    ];
    const agingMap = new Map<ReceivableAgingBucketKey, { count: number; amounts: number[] }>(
      agingSpecs.map((spec) => [spec.bucket, { count: 0, amounts: [] }])
    );

    for (const item of active) {
      const ageDays = Math.max(
        0,
        Math.floor((now.getTime() - item.openedAt.getTime()) / ONE_DAY_MS)
      );
      const key: ReceivableAgingBucketKey =
        ageDays < 30 ? "lt_30d" : ageDays <= 90 ? "d30_90" : "gt_90d";
      const bucket = agingMap.get(key);
      if (bucket !== undefined) {
        bucket.count += 1;
        bucket.amounts.push(item.outstandingMinor);
      }
    }

    const agingBuckets: ReceivableAgingBucket[] = agingSpecs.map(({ bucket, label }) => {
      const entry = agingMap.get(bucket);
      const outstandingMinor = sumMinorAmounts(entry?.amounts ?? []);
      return {
        bucket,
        label,
        count: entry?.count ?? 0,
        outstandingMinor,
        sharePct:
          totalOutstandingMinor > 0
            ? Math.round((outstandingMinor / totalOutstandingMinor) * 1000) / 10
            : 0
      };
    });

    const counterpartyMap = new Map<
      string,
      {
        counterpartyName: string;
        activeCount: number;
        settledCount: number;
        outstandingAmounts: number[];
        repaidAmounts: number[];
        overdueCount: number;
      }
    >();

    for (const item of nonCancelled) {
      const name = item.counterpartyName.trim();
      const key = name.toLowerCase();
      const entry = counterpartyMap.get(key) ?? {
        counterpartyName: name,
        activeCount: 0,
        settledCount: 0,
        outstandingAmounts: [],
        repaidAmounts: [],
        overdueCount: 0
      };
      if (item.status === "active") {
        entry.activeCount += 1;
        if (item.dueAt !== undefined && item.dueAt.getTime() < now.getTime()) {
          entry.overdueCount += 1;
        }
      } else if (item.status === "settled") {
        entry.settledCount += 1;
      }
      entry.outstandingAmounts.push(item.outstandingMinor);
      entry.repaidAmounts.push(item.confirmedRepaidMinor);
      counterpartyMap.set(key, entry);
    }

    const byCounterparty: ReceivableCounterpartyBreakdown[] = [...counterpartyMap.values()]
      .map((entry) => {
        const outstandingMinor = sumMinorAmounts(entry.outstandingAmounts);
        const confirmedRepaidMinor = sumMinorAmounts(entry.repaidAmounts);
        const basis = outstandingMinor + confirmedRepaidMinor;
        return {
          counterpartyName: entry.counterpartyName,
          activeCount: entry.activeCount,
          settledCount: entry.settledCount,
          outstandingMinor,
          confirmedRepaidMinor,
          recoveryRatePct: basis > 0 ? Math.round((confirmedRepaidMinor / basis) * 100) : 0,
          overdueCount: entry.overdueCount,
          shareOfOutstandingPct:
            totalOutstandingMinor > 0
              ? Math.round((outstandingMinor / totalOutstandingMinor) * 1000) / 10
              : 0
        };
      })
      .sort(
        (a, b) =>
          b.outstandingMinor - a.outstandingMinor ||
          b.confirmedRepaidMinor - a.confirmedRepaidMinor ||
          a.counterpartyName.localeCompare(b.counterpartyName)
      );

    return ReceivablesOverviewSchema.parse({
      summary: {
        totalOutstandingMinor,
        totalConfirmedRepaidMinor,
        totalOriginalPrincipalMinor,
        recoveryRatePct,
        activeCount: active.length,
        settledCount: settled.length,
        cancelledCount: cancelled.length,
        overdueCount: overdue.length,
        overdueMinor,
        repaidLast30dMinor: repaidLast30d.totalMinor,
        repaidLast30dCount: repaidLast30d.count,
        counterpartyCount: byCounterparty.length
      },
      agingBuckets,
      byCounterparty
    });
  }

  async list(userId: string, query: ListReceivablesQuery): Promise<ReceivablePage> {
    const page = await this.receivables.list(userId, query);
    return {
      items: page.items.map((item) => toReceivable(item, item)),
      pageInfo: { nextCursor: page.nextCursor, hasMore: page.hasMore, limit: query.limit }
    };
  }

  async get(userId: string, receivableId: ReceivableId): Promise<Receivable> {
    const stored = await this.receivables.findById(userId, receivableId);
    if (stored === null) throw new EntityNotFoundError("Receivable");
    const balance = await this.receivables.getBalance(userId, receivableId);
    return toReceivable(stored, balance);
  }

  /** Narrow passthrough so AssetsModule never deep-imports
   * ReceivableRepository (apps/api/CLAUDE.md's cross-module DI rule) --
   * used to detect an asset already moved into the receivables ledger. */
  findByLegacyAssetId(
    userId: string,
    legacyAssetId: string,
    tx: DbTx
  ): Promise<StoredReceivable | null> {
    return this.receivables.findByLegacyAssetId(userId, legacyAssetId, tx);
  }

  async listEvents(
    userId: string,
    receivableId: ReceivableId,
    query: ListReceivableEventsQuery
  ): Promise<ReceivableEventPage> {
    const stored = await this.receivables.findById(userId, receivableId);
    if (stored === null) throw new EntityNotFoundError("Receivable");
    const page = await this.receivables.listEvents(userId, receivableId, query);
    return {
      items: [...page.items],
      pageInfo: { nextCursor: page.nextCursor, hasMore: page.hasMore, limit: query.limit }
    };
  }

  updateMetadata(
    userId: string,
    receivableId: ReceivableId,
    patch: UpdateReceivableMetadata
  ): Promise<Receivable> {
    return withTxn(this.db, (tx) => this.updateMetadataInTx(userId, receivableId, patch, tx));
  }

  async updateMetadataInTx(
    userId: string,
    receivableId: ReceivableId,
    patch: UpdateReceivableMetadata,
    tx: DbTx
  ): Promise<Receivable> {
    const before = await this.receivables.findById(userId, receivableId, tx);
    if (before === null) throw new EntityNotFoundError("Receivable");

    const after = await this.receivables.updateMetadata(userId, receivableId, patch, tx);
    if (after === null) throw new EntityNotFoundError("Receivable");

    await this.audit.record(userId, "receivable.metadata.update", receivableId, tx, {
      fieldsChanged: Object.keys(patch)
    });

    const balance = await this.receivables.getBalance(userId, receivableId, tx);
    return toReceivable(after, balance);
  }

  recordRepayment(
    userId: string,
    receivableId: ReceivableId,
    input: RecordReceivableRepayment
  ): Promise<ReceivableMutationResult> {
    return withTxn(this.db, (tx) => this.recordRepaymentInTx(userId, receivableId, input, tx));
  }

  async recordRepaymentInTx(
    userId: string,
    receivableId: ReceivableId,
    input: RecordReceivableRepayment,
    tx: DbTx
  ): Promise<ReceivableMutationResult> {
    const stored = await this.receivables.findByIdForUpdate(userId, receivableId, tx);
    if (stored === null) throw new EntityNotFoundError("Receivable");
    const balance = await this.receivables.getBalance(userId, receivableId, tx);

    let transactionId: string;
    let amountMinor: number;
    let occurredAt: Date;
    let auditAction: string;

    if (input.captureMode === "receive_now") {
      assertNotOverpaying(balance.outstandingMinor, input.amountMinor);
      const transaction = await this.transactionsService.createInTx(
        userId,
        {
          accountId: input.accountId,
          type: "income",
          amountMinor: input.amountMinor,
          occurredAt: input.occurredAt,
          description: input.description,
          tags: []
        },
        "manual",
        tx,
        { purpose: "receivable_principal" }
      );
      transactionId = transaction.id;
      amountMinor = input.amountMinor;
      occurredAt = input.occurredAt;
      auditAction = "receivable.repayment.create";
    } else {
      const candidate = await this.transactionsService.findByIdInTx(
        userId,
        input.transactionId,
        tx
      );
      if (candidate === null) throw new EntityNotFoundError("Transaction");
      if (
        candidate.type !== "income" ||
        candidate.status !== "posted" ||
        candidate.transferGroupId !== undefined
      ) {
        throw new ReceivableTransactionIneligibleError();
      }
      const existingLink = await this.receivables.findEventByTransactionId(
        userId,
        candidate.id,
        tx
      );
      if (existingLink !== null) throw new ReceivableTransactionAlreadyLinkedError();
      assertNotOverpaying(balance.outstandingMinor, candidate.amountMinor);

      const reclassified = await this.transactionsService.reclassifyPurposeInTx(
        userId,
        candidate.id,
        "receivable_principal",
        tx
      );
      if (reclassified === null) throw new ReceivableTransactionIneligibleError();

      transactionId = candidate.id;
      amountMinor = candidate.amountMinor;
      occurredAt = candidate.occurredAt;
      auditAction = "receivable.repayment.link";
    }

    const event = await this.receivables.insertEvent(
      userId,
      receivableId,
      { kind: "repayment", amountMinor, occurredAt, transactionId },
      tx
    );

    await this.audit.record(userId, auditAction, receivableId, tx, {
      eventId: event.id,
      captureMode: input.captureMode
    });

    const after = await this.receivables.getBalance(userId, receivableId, tx);
    return { receivable: toReceivable(stored, after), event, transactionId };
  }

  createCorrection(
    userId: string,
    receivableId: ReceivableId,
    input: CreateReceivableCorrection
  ): Promise<ReceivableMutationResult> {
    return withTxn(this.db, (tx) => this.createCorrectionInTx(userId, receivableId, input, tx));
  }

  async createCorrectionInTx(
    userId: string,
    receivableId: ReceivableId,
    input: CreateReceivableCorrection,
    tx: DbTx
  ): Promise<ReceivableMutationResult> {
    const stored = await this.receivables.findByIdForUpdate(userId, receivableId, tx);
    if (stored === null) throw new EntityNotFoundError("Receivable");
    const balance = await this.receivables.getBalance(userId, receivableId, tx);
    assertCorrectionWithinBounds(balance.outstandingMinor, input.direction, input.amountMinor);

    const event = await this.receivables.insertEvent(
      userId,
      receivableId,
      {
        kind: input.direction === "increase" ? "correction_increase" : "correction_decrease",
        amountMinor: input.amountMinor,
        occurredAt: new Date(),
        reason: input.reason
      },
      tx
    );

    await this.audit.record(userId, "receivable.correction.create", receivableId, tx, {
      eventId: event.id,
      direction: input.direction
    });

    const after = await this.receivables.getBalance(userId, receivableId, tx);
    return { receivable: toReceivable(stored, after), event };
  }
}

function toReceivable(stored: StoredReceivable, balance: ReceivableBalance): Receivable {
  return ReceivableSchema.parse({
    id: stored.id,
    counterpartyName: stored.counterpartyName,
    note: stored.note,
    openedAt: stored.openedAt,
    dueAt: stored.dueAt,
    outstandingMinor: balance.outstandingMinor,
    confirmedRepaidMinor: balance.confirmedRepaidMinor,
    repaymentCount: balance.repaymentCount,
    status: deriveReceivableStatus(balance),
    isMigrated: stored.legacyAssetId !== undefined,
    createdAt: stored.createdAt,
    updatedAt: stored.updatedAt
  });
}
