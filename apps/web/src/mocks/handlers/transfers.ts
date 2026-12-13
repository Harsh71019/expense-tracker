import { sumMinorAmounts } from "@treasury-ops/shared";
import type { HttpHandler } from "msw";

import { applyBalanceDelta, findAccount, findTransaction } from "../data/store";
import type { TransactionDto } from "../data/store";
import { mockProblem } from "../data/problem";
import type { MockHttp, MockStore } from "./types";

export function transferHandlers(http: MockHttp, store: MockStore): HttpHandler[] {
  return [
    http.get("/v1/transfers/overview", ({ request, response }) => {
      const url = new URL(request.url);
      const rawRange = url.searchParams.get("range");
      const range = rawRange === "90d" || rawRange === "1y" ? rawRange : "30d";
      const now = new Date();
      const istFmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      });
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
      const bucket = range === "1y" ? "month" : "day";
      const daysBack = range === "30d" ? 29 : range === "90d" ? 89 : 364;
      const from = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);

      const legsByGroup = new Map<string, TransactionDto[]>();
      const allGroupIds = new Set<string>();
      for (const txn of store.transactions) {
        if (txn.transferGroupId === undefined || txn.status !== "posted") continue;
        allGroupIds.add(txn.transferGroupId);
        if (txn.occurredAt === null) continue;
        const occurredMs = Date.parse(txn.occurredAt);
        if (occurredMs < from.getTime() || occurredMs > now.getTime()) continue;
        const list = legsByGroup.get(txn.transferGroupId) ?? [];
        list.push(txn);
        legsByGroup.set(txn.transferGroupId, list);
      }

      const periodMap = new Map<
        string,
        { card: number[]; inv: number[]; sweep: number[]; count: number }
      >();
      const periods: string[] = [];
      if (bucket === "day") {
        for (let offset = daysBack; offset >= 0; offset -= 1) {
          const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
          const key = istFmt.format(d);
          periods.push(key);
          periodMap.set(key, { card: [], inv: [], sweep: [], count: 0 });
        }
      } else {
        for (let offset = 11; offset >= 0; offset -= 1) {
          const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 15));
          const key = `${istFmt.format(d).slice(0, 7)}-01`;
          if (!periodMap.has(key)) {
            periods.push(key);
            periodMap.set(key, { card: [], inv: [], sweep: [], count: 0 });
          }
        }
      }

      type CategoryBucket = "card_repayment" | "investment" | "savings_sweep";
      const corridorMap = new Map<
        string,
        {
          fromAccountId: string;
          fromAccountName: string;
          toAccountId: string;
          toAccountName: string;
          category: CategoryBucket;
          amounts: number[];
        }
      >();
      const allAmounts: number[] = [];
      const cardAmounts: number[] = [];
      const invAmounts: number[] = [];
      const sweepAmounts: number[] = [];
      let largestTransferMinor = 0;

      for (const legs of legsByGroup.values()) {
        const fromLeg = legs.find((l) => l.type === "expense");
        const toLeg = legs.find((l) => l.type === "income");
        if (fromLeg === undefined || toLeg === undefined || fromLeg.occurredAt === null) continue;
        const fromAccount = findAccount(store, fromLeg.accountId);
        const toAccount = findAccount(store, toLeg.accountId);
        const amountMinor = fromLeg.amountMinor;
        const category: CategoryBucket =
          toLeg.billId !== undefined || toAccount?.type === "credit_card"
            ? "card_repayment"
            : toAccount?.type === "investment"
              ? "investment"
              : "savings_sweep";
        allAmounts.push(amountMinor);
        if (amountMinor > largestTransferMinor) largestTransferMinor = amountMinor;
        if (category === "card_repayment") cardAmounts.push(amountMinor);
        else if (category === "investment") invAmounts.push(amountMinor);
        else sweepAmounts.push(amountMinor);

        const cKey = `${fromLeg.accountId}:${toLeg.accountId}:${category}`;
        const existing = corridorMap.get(cKey) ?? {
          fromAccountId: fromLeg.accountId,
          fromAccountName: fromAccount?.name ?? "Archived account",
          toAccountId: toLeg.accountId,
          toAccountName: toAccount?.name ?? "Archived account",
          category,
          amounts: []
        };
        existing.amounts.push(amountMinor);
        corridorMap.set(cKey, existing);

        const occurredDate = new Date(fromLeg.occurredAt);
        const pKey =
          bucket === "day"
            ? istFmt.format(occurredDate)
            : `${istFmt.format(occurredDate).slice(0, 7)}-01`;
        const pBucket = periodMap.get(pKey);
        if (pBucket !== undefined) {
          pBucket.count += 1;
          if (category === "card_repayment") pBucket.card.push(amountMinor);
          else if (category === "investment") pBucket.inv.push(amountMinor);
          else pBucket.sweep.push(amountMinor);
        }
      }

      const totalMovedMinor = sumMinorAmounts(allAmounts);
      const corridors = [...corridorMap.values()]
        .map((c) => {
          const movedMinor = sumMinorAmounts(c.amounts);
          return {
            fromAccountId: c.fromAccountId,
            fromAccountName: c.fromAccountName,
            toAccountId: c.toAccountId,
            toAccountName: c.toAccountName,
            category: c.category,
            movedMinor,
            transferCount: c.amounts.length,
            sharePct:
              totalMovedMinor > 0 ? Math.round((movedMinor / totalMovedMinor) * 1000) / 10 : 0
          };
        })
        .sort((a, b) => b.movedMinor - a.movedMinor);

      const flowSeries = periods.map((period) => {
        const p = periodMap.get(period);
        const cardRepaymentsMinor = sumMinorAmounts(p?.card ?? []);
        const investmentsMinor = sumMinorAmounts(p?.inv ?? []);
        const savingsSweepsMinor = sumMinorAmounts(p?.sweep ?? []);
        const instant = new Date(`${period}T06:00:00.000Z`);
        return {
          period,
          label: bucket === "day" ? dayFmt.format(instant) : monthFmt.format(instant),
          cardRepaymentsMinor,
          investmentsMinor,
          savingsSweepsMinor,
          totalMinor: cardRepaymentsMinor + investmentsMinor + savingsSweepsMinor,
          transferCount: p?.count ?? 0
        };
      });

      return response(200).json({
        range,
        from: from.toISOString(),
        to: now.toISOString(),
        bucket,
        summary: {
          totalMovedMinor,
          transferCount: allAmounts.length,
          avgTransferMinor:
            allAmounts.length > 0 ? Math.round(totalMovedMinor / allAmounts.length) : 0,
          largestTransferMinor,
          cardRepaymentsMinor: sumMinorAmounts(cardAmounts),
          cardRepaymentsCount: cardAmounts.length,
          investmentsMinor: sumMinorAmounts(invAmounts),
          investmentsCount: invAmounts.length,
          savingsSweepsMinor: sumMinorAmounts(sweepAmounts),
          savingsSweepsCount: sweepAmounts.length,
          uniqueCorridorsCount: corridors.length,
          lifetimeTransferCount: allGroupIds.size
        },
        corridors,
        flowSeries
      });
    }),

    http.post("/v1/transfers", async ({ request, response }) => {
      const key = request.headers.get("Idempotency-Key") ?? "";
      const existing = store.idempotency.transfers.get(key);
      if (existing !== undefined) {
        return response(200).json(existing, { headers: { "Idempotency-Replayed": "true" } });
      }

      const body = await request.json();
      if (body === undefined) {
        return response(422).json(
          mockProblem(422, "common.validation_failed", "Request body is required.")
        );
      }
      const from = findAccount(store, body.fromAccountId);
      const to = findAccount(store, body.toAccountId);
      if (from === undefined || to === undefined) {
        return response(422).json(
          mockProblem(422, "common.validation_failed", "Both accounts must exist.")
        );
      }

      const transferGroupId = store.nextTransferGroupId();
      const now = new Date().toISOString();
      const fromTransaction: TransactionDto = {
        id: store.nextTransactionId(),
        userId: store.profile.userId,
        accountId: from.id,
        type: "expense",
        amountMinor: body.amountMinor,
        currency: "INR",
        occurredAt: body.occurredAt,
        description: body.description,
        tags: body.tags ?? [],
        source: "manual",
        status: "posted",
        paymentRail: "unknown",
        counterpartyHandle: null,
        transferGroupId,
        createdAt: now,
        updatedAt: now
      };
      const toTransaction: TransactionDto = {
        id: store.nextTransactionId(),
        userId: store.profile.userId,
        accountId: to.id,
        type: "income",
        amountMinor: body.amountMinor,
        currency: "INR",
        occurredAt: body.occurredAt,
        description: body.description,
        tags: body.tags ?? [],
        source: "manual",
        status: "posted",
        paymentRail: "unknown",
        counterpartyHandle: null,
        transferGroupId,
        createdAt: now,
        updatedAt: now
      };
      store.transactions.push(fromTransaction, toTransaction);
      applyBalanceDelta(store, from.id, -fromTransaction.amountMinor);
      applyBalanceDelta(store, to.id, toTransaction.amountMinor);

      const transfer = { transferGroupId, fromTransaction, toTransaction };
      store.idempotency.transfers.set(key, transfer);
      return response(201).json(transfer);
    }),

    http.post("/v1/transfers/{transferGroupId}/reverse", ({ params, response }) => {
      const legs = store.transactions.filter(
        (transaction) => transaction.transferGroupId === params.transferGroupId
      );
      const fromLeg = legs.find((leg) => leg.type === "expense" && leg.status !== "reversal");
      const toLeg = legs.find((leg) => leg.type === "income" && leg.status !== "reversal");
      if (fromLeg === undefined || toLeg === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Transfer not found."));
      }

      if (fromLeg.status === "reversed" && fromLeg.reversedBy !== undefined) {
        const fromReversal = findTransaction(store, fromLeg.reversedBy);
        const toReversal =
          toLeg.reversedBy === undefined ? undefined : findTransaction(store, toLeg.reversedBy);
        if (fromReversal !== undefined && toReversal !== undefined) {
          return response(200).json(
            { transferGroupId: params.transferGroupId, legs: [fromReversal, toReversal] },
            { headers: { "Idempotency-Replayed": "true" } }
          );
        }
      }

      const now = new Date().toISOString();
      const reverseLeg = (leg: TransactionDto): TransactionDto => {
        const reversal: TransactionDto = {
          ...leg,
          id: store.nextTransactionId(),
          type: leg.type === "expense" ? "income" : "expense",
          status: "reversal",
          reversalOf: leg.id,
          description: `Reversal: ${leg.description}`,
          occurredAt: now,
          createdAt: now,
          updatedAt: now
        };
        store.transactions.push(reversal);
        leg.status = "reversed";
        leg.reversedBy = reversal.id;
        leg.updatedAt = now;
        applyBalanceDelta(
          store,
          leg.accountId,
          leg.type === "expense" ? leg.amountMinor : -leg.amountMinor
        );
        return reversal;
      };

      const fromReversal = reverseLeg(fromLeg);
      const toReversal = reverseLeg(toLeg);

      return response(200).json({
        transferGroupId: params.transferGroupId,
        legs: [fromReversal, toReversal]
      });
    })
  ];
}
