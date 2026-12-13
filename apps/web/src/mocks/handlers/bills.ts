import { ColumnMappingSchema, sumMinorAmounts, type ColumnMapping } from "@treasury-ops/shared";
import type { HttpHandler } from "msw";

import { applyBalanceDelta, findAccount } from "../data/store";
import type {
  BillPaymentResultDto,
  BillStatementUploadDto,
  CreditCardPaymentResultDto,
  MockStore,
  TransactionDto
} from "../data/store";
import { mockProblem } from "../data/problem";
import type { MockHttp } from "./types";

function activeUpload(store: MockStore, billId: string): BillStatementUploadDto | undefined {
  return store.billStatementUploads.find((upload) => upload.billId === billId && upload.active);
}

function mappingDto(mapping: ColumnMapping): BillStatementUploadDto["mapping"] {
  return {
    date: mapping.date,
    description: mapping.description,
    dateFormat: mapping.dateFormat,
    amountConvention: mapping.amountConvention,
    ...(mapping.amount === undefined ? {} : { amount: mapping.amount }),
    ...(mapping.debit === undefined ? {} : { debit: mapping.debit }),
    ...(mapping.credit === undefined ? {} : { credit: mapping.credit })
  };
}

export function billHandlers(http: MockHttp, store: MockStore): HttpHandler[] {
  return [
    http.get("/v1/bills", ({ request, response }) => {
      const url = new URL(request.url);
      const accountId = url.searchParams.get("accountId");
      const reconciliationStatus = url.searchParams.get("reconciliationStatus");
      const paymentStatus = url.searchParams.get("paymentStatus");
      const requestedLimit = Number(url.searchParams.get("limit") ?? "50");
      const items = store.bills
        .filter((bill) => accountId === null || bill.accountId === accountId)
        .filter(
          (bill) =>
            reconciliationStatus === null || bill.reconciliationStatus === reconciliationStatus
        )
        .filter((bill) => paymentStatus === null || bill.paymentStatus === paymentStatus)
        .slice(0, requestedLimit);
      return response(200).json({
        items,
        pageInfo: { nextCursor: null, hasMore: false, limit: requestedLimit }
      });
    }),

    http.get("/v1/bills/overview", ({ response }) => {
      const now = new Date();
      const istMonthFmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit"
      });
      const monthLabelFmt = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        month: "short"
      });
      const currentMonth = istMonthFmt.format(now).slice(0, 7);
      const activeCards = store.accounts.filter(
        (account) => account.type === "credit_card" && !account.isArchived
      );
      const unpaidBills = store.bills.filter(
        (bill) => bill.paymentStatus !== "paid" && bill.remainingMinor > 0
      );
      const overdueBills = unpaidBills.filter(
        (bill) => bill.dueDate !== null && Date.parse(bill.dueDate) < now.getTime()
      );
      const totalDueMinor = sumMinorAmounts(unpaidBills.map((bill) => bill.remainingMinor));
      const totalBilledMinor = sumMinorAmounts(store.bills.map((bill) => bill.amountDueMinor));
      const overdueMinor = sumMinorAmounts(overdueBills.map((bill) => bill.remainingMinor));
      const reconciledCount = store.bills.filter(
        (bill) => bill.reconciliationStatus === "reconciled"
      ).length;
      const unreconciledCount = store.bills.length - reconciledCount;
      const reconciliationRatePct =
        store.bills.length > 0 ? Math.round((reconciledCount / store.bills.length) * 100) : 0;
      const paidThisMonthTxns = store.transactions.filter(
        (txn) =>
          txn.billId !== undefined &&
          txn.type === "income" &&
          txn.status === "posted" &&
          txn.occurredAt !== null &&
          istMonthFmt.format(new Date(txn.occurredAt)).slice(0, 7) === currentMonth
      );
      const paidThisMonthMinor = sumMinorAmounts(paidThisMonthTxns.map((txn) => txn.amountMinor));
      const totalCardDebtMinor = sumMinorAmounts(
        activeCards.map((card) => Math.max(0, -card.balanceMinor))
      );

      const cards = activeCards.map((card) => {
        const cardBills = store.bills
          .filter((bill) => bill.accountId === card.id)
          .sort(
            (a, b) =>
              (b.dueDate === null ? 0 : Date.parse(b.dueDate)) -
              (a.dueDate === null ? 0 : Date.parse(a.dueDate))
          );
        const cardUnpaid = cardBills.filter(
          (bill) => bill.paymentStatus !== "paid" && bill.remainingMinor > 0
        );
        const unpaidBillsMinor = sumMinorAmounts(cardUnpaid.map((bill) => bill.remainingMinor));
        const debtMinor = Math.max(0, -card.balanceMinor);
        const unbilledMinor = Math.max(0, debtMinor - unpaidBillsMinor);
        return {
          accountId: card.id,
          accountName: card.name,
          cardBalanceMinor: card.balanceMinor,
          debtMinor,
          unpaidBillsMinor,
          unbilledMinor,
          shareOfDuePct:
            totalDueMinor > 0 ? Math.round((unpaidBillsMinor / totalDueMinor) * 1000) / 10 : 0,
          shareOfDebtPct:
            totalCardDebtMinor > 0 ? Math.round((debtMinor / totalCardDebtMinor) * 1000) / 10 : 0,
          billsCount: cardBills.length,
          unpaidBillsCount: cardUnpaid.length,
          unreconciledCount: cardBills.filter(
            (bill) => bill.reconciliationStatus === "awaiting_statement"
          ).length,
          statementDay: card.creditCardConfig?.statementDay ?? null,
          dueDay: card.creditCardConfig?.dueDay ?? null,
          nextStatementAt: card.creditCardConfig?.nextStatementAt ?? null,
          latestBill: cardBills[0] ?? null
        };
      });

      const upcomingStatementBalanceMinor = sumMinorAmounts(
        cards.map((card) => card.unbilledMinor)
      );
      const nextDueBill = [...unpaidBills].sort(
        (a, b) =>
          (a.dueDate === null ? 0 : Date.parse(a.dueDate)) -
          (b.dueDate === null ? 0 : Date.parse(b.dueDate))
      )[0];

      const monthlyTrend = [];
      for (let offset = -5; offset <= 0; offset += 1) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 15));
        const monthKey = istMonthFmt.format(d).slice(0, 7);
        const monthBills = store.bills.filter(
          (bill) =>
            bill.dueDate !== null &&
            istMonthFmt.format(new Date(bill.dueDate)).slice(0, 7) === monthKey
        );
        const monthReconciled = monthBills.filter(
          (bill) => bill.reconciliationStatus === "reconciled"
        ).length;
        monthlyTrend.push({
          month: monthKey,
          label: monthLabelFmt.format(d),
          billedMinor: sumMinorAmounts(monthBills.map((bill) => bill.amountDueMinor)),
          paidMinor: sumMinorAmounts(monthBills.map((bill) => bill.paidMinor)),
          remainingMinor: sumMinorAmounts(monthBills.map((bill) => bill.remainingMinor)),
          billsCount: monthBills.length,
          reconciledCount: monthReconciled,
          reconciliationRatePct:
            monthBills.length > 0 ? Math.round((monthReconciled / monthBills.length) * 100) : 0
        });
      }

      return response(200).json({
        summary: {
          totalDueMinor,
          totalBilledMinor,
          paidThisMonthMinor,
          paidThisMonthCount: paidThisMonthTxns.length,
          upcomingStatementBalanceMinor,
          totalCardDebtMinor,
          activeCardCount: activeCards.length,
          totalBillsCount: store.bills.length,
          unpaidBillsCount: unpaidBills.length,
          reconciledCount,
          unreconciledCount,
          reconciliationRatePct,
          overdueCount: overdueBills.length,
          overdueMinor,
          nextDueDate: nextDueBill?.dueDate ?? null,
          nextDueAccountName:
            nextDueBill === undefined
              ? null
              : (findAccount(store, nextDueBill.accountId)?.name ?? null)
        },
        cards,
        monthlyTrend
      });
    }),

    http.get("/v1/bills/{billId}", ({ params, response }) => {
      const bill = store.bills.find((candidate) => candidate.id === params.billId);
      const account = bill === undefined ? undefined : findAccount(store, bill.accountId);
      if (bill === undefined || account === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Bill not found."));
      }
      const upload = activeUpload(store, bill.id);
      return response(200).json({
        bill,
        account,
        ...(upload === undefined ? {} : { activeStatement: upload }),
        reconciliation: {
          stats: upload?.stats ?? {
            total: 0,
            matched: 0,
            missing: 0,
            ambiguous: 0,
            acknowledged: 0
          },
          unresolved:
            upload === undefined
              ? 0
              : Math.max(0, upload.stats.total - upload.stats.matched - upload.stats.acknowledged),
          canReconcile: upload?.status === "staged",
          extraTransactions: []
        }
      });
    }),

    http.post("/v1/bills/{billId}/statement", async ({ params, request, response }) => {
      const bill = store.bills.find((candidate) => candidate.id === params.billId);
      if (bill === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Bill not found."));
      }
      const key = request.headers.get("Idempotency-Key") ?? "";
      const replay = store.idempotency.billStatementUploads.get(key);
      if (replay !== undefined) {
        return response(200).json(replay, { headers: { "Idempotency-Replayed": "true" } });
      }
      const form = await request.formData();
      const file = form.get("file");
      const rawMapping = form.get("mapping");
      if (!(file instanceof File) || typeof rawMapping !== "string") {
        return response(422).json(
          mockProblem(422, "bill.invalid_statement_file", "Choose a CSV statement and mapping.")
        );
      }
      let parsedMapping: unknown;
      try {
        parsedMapping = JSON.parse(rawMapping);
      } catch {
        return response(422).json(
          mockProblem(422, "bill.invalid_statement_file", "Statement mapping is invalid.")
        );
      }
      const mapping = ColumnMappingSchema.safeParse(parsedMapping);
      if (!mapping.success) {
        return response(422).json(
          mockProblem(422, "bill.invalid_statement_file", "Statement mapping is invalid.")
        );
      }
      for (const upload of store.billStatementUploads) {
        if (upload.billId === bill.id) upload.active = false;
      }
      const now = new Date().toISOString();
      const upload: BillStatementUploadDto = {
        id: store.nextBillStatementUploadId(),
        userId: store.profile.userId,
        billId: bill.id,
        filename: file.name,
        fileHash: `${file.name}:${file.size}`,
        mapping: mappingDto(mapping.data),
        status: "staged",
        active: true,
        stats: { total: 0, matched: 0, missing: 0, ambiguous: 0, acknowledged: 0 },
        acknowledgedExtraTransactionIds: [],
        createdAt: now,
        updatedAt: now
      };
      store.billStatementUploads.push(upload);
      store.idempotency.billStatementUploads.set(key, upload);
      return response(201).json(upload);
    }),

    http.get("/v1/bills/{billId}/statement/rows", ({ params, response }) => {
      const upload = activeUpload(store, params.billId);
      if (upload === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Statement not found."));
      }
      const items = store.billStatementRows.filter((row) => row.uploadId === upload.id);
      return response(200).json({
        items,
        pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
      });
    }),

    http.post("/v1/bills/{billId}/statement/reconcile", ({ params, request, response }) => {
      const bill = store.bills.find((candidate) => candidate.id === params.billId);
      const upload = activeUpload(store, params.billId);
      if (bill === undefined || upload === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Statement not found."));
      }
      const key = request.headers.get("Idempotency-Key") ?? "";
      const replay = store.idempotency.billReconcile.get(key);
      if (replay !== undefined) {
        return response(200).json(replay, { headers: { "Idempotency-Replayed": "true" } });
      }
      bill.reconciliationStatus = "reconciled";
      bill.updatedAt = new Date().toISOString();
      store.idempotency.billReconcile.set(key, bill);
      return response(200).json(bill);
    }),

    http.post("/v1/bills/{billId}/pay", async ({ params, request, response }) => {
      const bill = store.bills.find((candidate) => candidate.id === params.billId);
      if (bill === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Bill not found."));
      }
      const key = request.headers.get("Idempotency-Key") ?? "";
      const replay = store.idempotency.billPayments.get(key);
      if (replay !== undefined) {
        return response(200).json(replay, { headers: { "Idempotency-Replayed": "true" } });
      }
      const body = await request.json();
      const source = body === undefined ? undefined : findAccount(store, body.fromAccountId);
      const card = findAccount(store, bill.accountId);
      if (body === undefined || source === undefined || card === undefined) {
        return response(404).json(
          mockProblem(404, "common.not_found", "Payment account not found.")
        );
      }
      if (bill.reconciliationStatus !== "reconciled") {
        return response(409).json(
          mockProblem(409, "bill.not_reconciled", "Reconcile the statement before payment.")
        );
      }
      if (body.amountMinor > bill.remainingMinor) {
        return response(409).json(
          mockProblem(409, "bill.overpayment", "Payment exceeds the remaining bill.")
        );
      }
      const now = new Date().toISOString();
      const transferGroupId = store.nextTransferGroupId();
      const common = {
        userId: store.profile.userId,
        amountMinor: body.amountMinor,
        occurredAt: body.occurredAt,
        description: "Credit card bill payment",
        tags: ["credit-card-bill"],
        currency: "INR" as const,
        source: "manual" as const,
        status: "posted" as const,
        paymentRail: "unknown" as const,
        counterpartyHandle: null,
        transferGroupId,
        createdAt: now,
        updatedAt: now
      };
      const fromTransaction: TransactionDto = {
        ...common,
        id: store.nextTransactionId(),
        accountId: source.id,
        type: "expense"
      };
      const toTransaction: TransactionDto = {
        ...common,
        id: store.nextTransactionId(),
        accountId: card.id,
        type: "income",
        billId: bill.id
      };
      store.transactions.push(fromTransaction, toTransaction);
      applyBalanceDelta(store, source.id, -body.amountMinor);
      applyBalanceDelta(store, card.id, body.amountMinor);
      bill.paidMinor += body.amountMinor;
      bill.remainingMinor = Math.max(0, bill.amountDueMinor - bill.paidMinor);
      bill.paymentStatus = bill.remainingMinor === 0 ? "paid" : "partial";
      bill.updatedAt = now;
      const result: BillPaymentResultDto = {
        bill,
        transfer: { transferGroupId, fromTransaction, toTransaction }
      };
      store.idempotency.billPayments.set(key, result);
      return response(200).json(result);
    }),

    http.post("/v1/credit-card-payments", async ({ request, response }) => {
      const key = request.headers.get("Idempotency-Key") ?? "";
      const replay = store.idempotency.creditCardPayments.get(key);
      if (replay !== undefined) {
        return response(200).json(replay, { headers: { "Idempotency-Replayed": "true" } });
      }
      const body = await request.json();
      if (body === undefined) {
        return response(422).json(
          mockProblem(422, "common.validation_failed", "Payment details are required.")
        );
      }
      const source = store.transactions.find(
        (transaction) => transaction.id === body.transactionId
      );
      const sourceAccount = source === undefined ? undefined : findAccount(store, source.accountId);
      const card = findAccount(store, body.creditCardAccountId);
      if (source === undefined || sourceAccount === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Transaction not found."));
      }
      if (
        source.type !== "expense" ||
        source.status !== "posted" ||
        source.transferGroupId !== undefined ||
        source.billId !== undefined ||
        sourceAccount.type === "credit_card"
      ) {
        return response(409).json(
          mockProblem(409, "bill.invalid_payment_source", "Transaction cannot be linked.")
        );
      }
      if (card === undefined || card.type !== "credit_card" || card.isArchived) {
        return response(409).json(
          mockProblem(409, "bill.invalid_account_type", "Choose an active credit card.")
        );
      }
      const bill =
        body.billId === undefined
          ? undefined
          : store.bills.find((candidate) => candidate.id === body.billId);
      if (body.billId !== undefined && bill === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Bill not found."));
      }
      if (bill !== undefined && bill.accountId !== card.id) {
        return response(409).json(
          mockProblem(409, "bill.payment_account_mismatch", "Bill does not belong to this card.")
        );
      }
      if (bill !== undefined && source.amountMinor > bill.remainingMinor) {
        return response(409).json(
          mockProblem(409, "bill.overpayment", "Payment exceeds the remaining bill.")
        );
      }

      const now = new Date().toISOString();
      const transferGroupId = store.nextTransferGroupId();
      source.transferGroupId = transferGroupId;
      source.updatedAt = now;
      const toTransaction: TransactionDto = {
        id: store.nextTransactionId(),
        userId: store.profile.userId,
        accountId: card.id,
        type: "income",
        amountMinor: source.amountMinor,
        occurredAt: source.occurredAt,
        description: `Credit card payment · ${source.description}`.slice(0, 500),
        tags: ["credit-card-bill"],
        currency: "INR",
        source: "manual",
        status: "posted",
        paymentRail: "unknown",
        counterpartyHandle: null,
        transferGroupId,
        ...(bill === undefined ? {} : { billId: bill.id }),
        createdAt: now,
        updatedAt: now
      };
      store.transactions.push(toTransaction);
      applyBalanceDelta(store, card.id, source.amountMinor);
      if (bill !== undefined) {
        bill.paidMinor += source.amountMinor;
        bill.remainingMinor = Math.max(0, bill.amountDueMinor - bill.paidMinor);
        bill.paymentStatus = bill.remainingMinor === 0 ? "paid" : "partial";
        bill.updatedAt = now;
      }
      const result: CreditCardPaymentResultDto = {
        transfer: { transferGroupId, fromTransaction: source, toTransaction },
        ...(bill === undefined ? {} : { bill })
      };
      store.idempotency.creditCardPayments.set(key, result);
      return response(200).json(result);
    })
  ];
}
