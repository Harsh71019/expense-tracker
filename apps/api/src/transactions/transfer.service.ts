import { Inject, Injectable } from "@nestjs/common";
import {
  MonthSchema,
  sumMinorAmounts,
  TransfersOverviewSchema,
  type CreateTransfer,
  type CreditCardBillId,
  type Transaction,
  type TransferCategoryBucket,
  type TransferCorridor,
  type TransferFlowPoint,
  type TransferGroupId,
  type TransfersOverview,
  type TransfersOverviewRange
} from "@treasury-ops/shared";
import { Logger } from "nestjs-pino";

import { AccountRepository } from "../accounts/account.repository.js";
import { assertBalanceDeltaApplied } from "../accounts/balance-delta.js";
import { AuditRepository } from "../audit/audit.repository.js";
import { DATABASE_CONNECTION } from "../common/db/db.module.js";
import type { DrizzleDb } from "../common/db/db.module.js";
import { withTxn } from "../common/db/db-txn.js";
import type { DbTx } from "../common/db/db-txn.js";
import { isUniqueViolation } from "../common/db/postgres-error.js";
import { EntityNotFoundError } from "../common/errors/entity-not-found.error.js";
import { TransactionNotReversibleError } from "../common/errors/transaction-not-reversible.error.js";
import { LogEvent } from "../common/logging/events.js";
import {
  addDaysUtc,
  addMonthsInIST,
  istCalendarDateStartUtc,
  istMonthBounds,
  toISTCalendarDate,
  toISTMonth
} from "../common/time/ist.js";
import { TransactionRepository } from "./transaction.repository.js";

export type TransferResult = Readonly<{
  transferGroupId: string;
  fromTransaction: Transaction;
  toTransaction: Transaction;
  replayed: boolean;
}>;

export type TransferReverseResult = Readonly<{
  transferGroupId: string;
  legs: [Transaction, Transaction];
  replayed: boolean;
}>;

type TransferLogger = Pick<Logger, "log" | "warn">;
type TransferCoreResult = Omit<TransferResult, "replayed">;
type CreateTransferInTxOptions = Readonly<{
  idempotencyKey?: string;
  toLegBillId?: CreditCardBillId;
}>;

@Injectable()
export class TransferService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: DrizzleDb,
    private readonly accounts: AccountRepository,
    private readonly transactions: TransactionRepository,
    private readonly audit: AuditRepository,
    @Inject(Logger) private readonly logger: TransferLogger
  ) {}

  async create(
    userId: string,
    input: CreateTransfer,
    idempotencyKey: string | undefined
  ): Promise<TransferResult> {
    try {
      const transfer = await withTxn(this.db, (tx) =>
        this.createInTx(userId, input, tx, idempotencyKey === undefined ? {} : { idempotencyKey })
      );
      this.logger.log(
        {
          event: LogEvent.TransferCreated,
          transferGroupId: transfer.transferGroupId,
          fromAccountId: input.fromAccountId,
          toAccountId: input.toAccountId,
          amountMinor: input.amountMinor
        },
        "transfer created"
      );
      return { ...transfer, replayed: false };
    } catch (error) {
      if (idempotencyKey === undefined || !isUniqueViolation(error)) throw error;
      const fromTransaction = await this.transactions.findByIdempotencyKey(userId, idempotencyKey);
      if (fromTransaction === null || fromTransaction.transferGroupId === undefined) throw error;
      const legs = await this.transactions.findLegsByTransferGroupId(
        userId,
        fromTransaction.transferGroupId
      );
      const toTransaction = legs.find((leg) => leg.id !== fromTransaction.id);
      if (toTransaction === undefined) throw error;
      this.logger.warn(
        {
          event: LogEvent.IdempotencyDuplicate,
          key: idempotencyKey,
          originalTxnId: fromTransaction.id
        },
        "idempotent transfer replay served"
      );
      return {
        transferGroupId: fromTransaction.transferGroupId,
        fromTransaction,
        toTransaction,
        replayed: true
      };
    }
  }

  async createInTx(
    userId: string,
    input: CreateTransfer,
    tx: DbTx,
    options: CreateTransferInTxOptions = {}
  ): Promise<TransferCoreResult> {
    assertBalanceDeltaApplied(
      await this.accounts.applyBalanceDelta(userId, input.fromAccountId, -input.amountMinor, tx)
    );
    assertBalanceDeltaApplied(
      await this.accounts.applyBalanceDelta(userId, input.toAccountId, input.amountMinor, tx)
    );

    const transferGroupId = crypto.randomUUID();
    const fromTransaction = await this.transactions.create(
      userId,
      {
        accountId: input.fromAccountId,
        type: "expense",
        amountMinor: input.amountMinor,
        occurredAt: input.occurredAt,
        description: input.description,
        tags: input.tags
      },
      options.idempotencyKey,
      tx,
      transferGroupId
    );
    const toTransaction = await this.transactions.create(
      userId,
      {
        accountId: input.toAccountId,
        type: "income",
        amountMinor: input.amountMinor,
        occurredAt: input.occurredAt,
        description: input.description,
        tags: input.tags
      },
      undefined,
      tx,
      transferGroupId,
      "manual",
      options.toLegBillId
    );

    await this.audit.record(userId, "transfer.create", fromTransaction.id, tx);
    await this.audit.record(userId, "transfer.create", toTransaction.id, tx);

    return { transferGroupId, fromTransaction, toTransaction };
  }

  async reverse(userId: string, transferGroupId: TransferGroupId): Promise<TransferReverseResult> {
    try {
      const reversal = await withTxn(this.db, async (tx) => {
        const legs = await this.transactions.findPostedLegsByTransferGroupId(
          userId,
          transferGroupId,
          tx
        );
        if (legs.length !== 2) {
          const existing = await this.transactions.findLegsByTransferGroupId(
            userId,
            transferGroupId,
            tx
          );
          if (existing.length === 0) throw new EntityNotFoundError("Transfer");
          throw new TransactionNotReversibleError();
        }

        const newTransferGroupId = crypto.randomUUID();
        const reversedLegs: Transaction[] = [];
        for (const leg of legs) {
          const reversalLeg = await this.transactions.createReversal(
            userId,
            leg,
            tx,
            newTransferGroupId
          );
          if (!(await this.transactions.markReversed(userId, leg.id, reversalLeg.id, tx))) {
            throw new TransactionNotReversibleError();
          }
          const deltaMinor = leg.type === "expense" ? leg.amountMinor : -leg.amountMinor;
          assertBalanceDeltaApplied(
            await this.accounts.applyReversalBalanceDelta(userId, leg.accountId, deltaMinor, tx)
          );
          await this.audit.record(userId, "transfer.reverse", reversalLeg.id, tx);
          reversedLegs.push(reversalLeg);
        }

        return legsPair(newTransferGroupId, reversedLegs);
      });
      this.logger.log(
        { event: LogEvent.TransferReversed, transferGroupId: reversal.transferGroupId },
        "transfer reversed"
      );
      return { ...reversal, replayed: false };
    } catch (error) {
      const legs = await this.transactions.findLegsByTransferGroupId(userId, transferGroupId);
      if (legs.length !== 2) throw error;

      const reversals = await Promise.all(
        legs.map((leg) => this.transactions.findByReversalOf(userId, leg.id))
      );
      const [first, second] = reversals;
      if (first === null || first === undefined || second === null || second === undefined)
        throw error;
      if (first.transferGroupId === undefined) throw error;

      this.logger.warn(
        { event: LogEvent.IdempotencyDuplicate, originalTxnId: first.id },
        "transfer reversal replay served"
      );
      return { ...legsPair(first.transferGroupId, [first, second]), replayed: true };
    }
  }

  async getOverview(
    userId: string,
    range: TransfersOverviewRange,
    now = new Date()
  ): Promise<TransfersOverview> {
    const today = istCalendarDateStartUtc(now);
    const toExclusive = addDaysUtc(today, 1);
    const bucket: "day" | "month" = range === "1y" ? "month" : "day";
    const from =
      range === "30d"
        ? addDaysUtc(today, -29)
        : range === "90d"
          ? addDaysUtc(today, -89)
          : addMonthsInIST(istMonthBounds(MonthSchema.parse(toISTMonth(now))).start, -11);

    const periods: string[] = [];
    if (bucket === "day") {
      for (let cursor = from; cursor < toExclusive; cursor = addDaysUtc(cursor, 1)) {
        periods.push(toISTCalendarDate(cursor));
      }
    } else {
      for (let cursor = from; cursor < toExclusive; cursor = addMonthsInIST(cursor, 1)) {
        periods.push(`${toISTMonth(cursor)}-01`);
      }
    }

    const [legs, allAccounts, lifetimeTransferCount] = await Promise.all([
      this.transactions.findPostedTransferLegsInRange(userId, from, toExclusive),
      this.accounts.listAll(userId),
      this.transactions.countLifetimeTransfers(userId)
    ]);

    const accountById = new Map(allAccounts.map((account) => [account.id, account]));
    const legsByGroup = new Map<string, Transaction[]>();
    for (const leg of legs) {
      if (leg.transferGroupId === undefined) continue;
      const list = legsByGroup.get(leg.transferGroupId) ?? [];
      list.push(leg);
      legsByGroup.set(leg.transferGroupId, list);
    }

    const periodBuckets = new Map<
      string,
      {
        cardRepaymentsAmounts: number[];
        investmentsAmounts: number[];
        savingsSweepsAmounts: number[];
        transferCount: number;
      }
    >();
    for (const period of periods) {
      periodBuckets.set(period, {
        cardRepaymentsAmounts: [],
        investmentsAmounts: [],
        savingsSweepsAmounts: [],
        transferCount: 0
      });
    }

    const corridorBuckets = new Map<
      string,
      {
        fromAccountId: string;
        fromAccountName: string;
        toAccountId: string;
        toAccountName: string;
        category: TransferCategoryBucket;
        amounts: number[];
      }
    >();

    const allAmounts: number[] = [];
    const cardRepaymentsAmounts: number[] = [];
    const investmentsAmounts: number[] = [];
    const savingsSweepsAmounts: number[] = [];
    let largestTransferMinor = 0;

    for (const groupLegs of legsByGroup.values()) {
      const fromLeg = groupLegs.find((leg) => leg.type === "expense");
      const toLeg = groupLegs.find((leg) => leg.type === "income");
      if (fromLeg === undefined || toLeg === undefined) continue;

      const fromAccount = accountById.get(fromLeg.accountId);
      const toAccount = accountById.get(toLeg.accountId);
      const amountMinor = fromLeg.amountMinor;
      const category: TransferCategoryBucket =
        toLeg.billId !== undefined || toAccount?.type === "credit_card"
          ? "card_repayment"
          : toAccount?.type === "investment"
            ? "investment"
            : "savings_sweep";

      allAmounts.push(amountMinor);
      if (amountMinor > largestTransferMinor) largestTransferMinor = amountMinor;
      if (category === "card_repayment") cardRepaymentsAmounts.push(amountMinor);
      else if (category === "investment") investmentsAmounts.push(amountMinor);
      else savingsSweepsAmounts.push(amountMinor);

      const corridorKey = `${fromLeg.accountId}:${toLeg.accountId}:${category}`;
      const corridor = corridorBuckets.get(corridorKey) ?? {
        fromAccountId: fromLeg.accountId,
        fromAccountName: fromAccount?.name ?? "Archived account",
        toAccountId: toLeg.accountId,
        toAccountName: toAccount?.name ?? "Archived account",
        category,
        amounts: []
      };
      corridor.amounts.push(amountMinor);
      corridorBuckets.set(corridorKey, corridor);

      const periodKey =
        bucket === "day"
          ? toISTCalendarDate(fromLeg.occurredAt)
          : `${toISTMonth(fromLeg.occurredAt)}-01`;
      const pBucket = periodBuckets.get(periodKey);
      if (pBucket !== undefined) {
        pBucket.transferCount += 1;
        if (category === "card_repayment") pBucket.cardRepaymentsAmounts.push(amountMinor);
        else if (category === "investment") pBucket.investmentsAmounts.push(amountMinor);
        else pBucket.savingsSweepsAmounts.push(amountMinor);
      }
    }

    const totalMovedMinor = sumMinorAmounts(allAmounts);
    const transferCount = allAmounts.length;
    const avgTransferMinor = transferCount > 0 ? Math.round(totalMovedMinor / transferCount) : 0;

    const corridors: TransferCorridor[] = [...corridorBuckets.values()]
      .map((corridor) => {
        const movedMinor = sumMinorAmounts(corridor.amounts);
        return {
          fromAccountId: corridor.fromAccountId,
          fromAccountName: corridor.fromAccountName,
          toAccountId: corridor.toAccountId,
          toAccountName: corridor.toAccountName,
          category: corridor.category,
          movedMinor,
          transferCount: corridor.amounts.length,
          sharePct: totalMovedMinor > 0 ? Math.round((movedMinor / totalMovedMinor) * 1000) / 10 : 0
        };
      })
      .sort(
        (a, b) =>
          b.movedMinor - a.movedMinor ||
          b.transferCount - a.transferCount ||
          a.fromAccountName.localeCompare(b.fromAccountName)
      );

    const dayFmt = new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kolkata"
    });
    const monthFmt = new Intl.DateTimeFormat("en-IN", {
      month: "short",
      year: "2-digit",
      timeZone: "Asia/Kolkata"
    });

    const flowSeries: TransferFlowPoint[] = periods.map((period) => {
      const pBucket = periodBuckets.get(period);
      const cardRepaymentsMinor = sumMinorAmounts(pBucket?.cardRepaymentsAmounts ?? []);
      const investmentsMinor = sumMinorAmounts(pBucket?.investmentsAmounts ?? []);
      const savingsSweepsMinor = sumMinorAmounts(pBucket?.savingsSweepsAmounts ?? []);
      const instant = new Date(`${period}T06:00:00.000Z`);
      return {
        period,
        label: bucket === "day" ? dayFmt.format(instant) : monthFmt.format(instant),
        cardRepaymentsMinor,
        investmentsMinor,
        savingsSweepsMinor,
        totalMinor: cardRepaymentsMinor + investmentsMinor + savingsSweepsMinor,
        transferCount: pBucket?.transferCount ?? 0
      };
    });

    return TransfersOverviewSchema.parse({
      range,
      from,
      to: new Date(toExclusive.getTime() - 1),
      bucket,
      summary: {
        totalMovedMinor,
        transferCount,
        avgTransferMinor,
        largestTransferMinor,
        cardRepaymentsMinor: sumMinorAmounts(cardRepaymentsAmounts),
        cardRepaymentsCount: cardRepaymentsAmounts.length,
        investmentsMinor: sumMinorAmounts(investmentsAmounts),
        investmentsCount: investmentsAmounts.length,
        savingsSweepsMinor: sumMinorAmounts(savingsSweepsAmounts),
        savingsSweepsCount: savingsSweepsAmounts.length,
        uniqueCorridorsCount: corridors.length,
        lifetimeTransferCount
      },
      corridors,
      flowSeries
    });
  }
}

function legsPair(
  transferGroupId: string,
  legs: Transaction[]
): { transferGroupId: string; legs: [Transaction, Transaction] } {
  const [first, second] = legs;
  if (first === undefined || second === undefined) {
    throw new TransactionNotReversibleError();
  }
  return { transferGroupId, legs: [first, second] };
}
