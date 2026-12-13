import { computeNextOccurrence, divideMinorAmount, sumMinorAmounts } from "@treasury-ops/shared";
import type { HttpHandler } from "msw";

import { findAccount, findCategory, type RecurringStatsDto } from "../data/store";
import { mockProblem } from "../data/problem";
import type { MockHttp, MockStore } from "./types";

export function recurringHandlers(http: MockHttp, store: MockStore): HttpHandler[] {
  return [
    http.get("/v1/recurring", ({ response }) => response(200).json(store.recurringRules)),

    http.get("/v1/recurring/stats", ({ response }) => response(200).json(recurringStats(store))),

    http.get("/v1/recurring/overview", ({ response }) =>
      response(200).json(recurringOverview(store))
    ),

    http.post("/v1/recurring", async ({ request, response }) => {
      const key = request.headers.get("Idempotency-Key") ?? "";
      const replay = store.idempotency.recurringRules.get(key);
      if (replay !== undefined) {
        return response(200).json(replay, { headers: { "Idempotency-Replayed": "true" } });
      }
      const body = await request.json();
      if (body === undefined || body.startAt === null) {
        return response(422).json(
          mockProblem(422, "common.validation_failed", "Request body is required.")
        );
      }
      if (findAccount(store, body.template.accountId) === undefined) {
        return response(404).json(mockProblem(404, "common.not_found", "Account not found."));
      }
      if (
        body.template.categoryId !== undefined &&
        findCategory(store, body.template.categoryId) === undefined
      ) {
        return response(404).json(mockProblem(404, "common.not_found", "Category not found."));
      }
      const now = new Date().toISOString();
      const rule = {
        id: store.nextRecurringRuleId(),
        userId: store.profile.userId,
        template: { ...body.template, tags: body.template.tags ?? [] },
        rrule: body.rrule,
        startAt: body.startAt,
        nextRunAt: body.startAt,
        isPaused: false,
        autoPost: body.autoPost ?? true,
        createdAt: now,
        updatedAt: now
      };
      store.recurringRules.push(rule);
      store.idempotency.recurringRules.set(key, rule);
      return response(201).json(rule);
    }),

    http.patch("/v1/recurring/{ruleId}", async ({ params, request, response }) => {
      const key = request.headers.get("Idempotency-Key") ?? "";
      const replay = store.idempotency.recurringRules.get(key);
      if (replay !== undefined) {
        return response(200).json(replay, { headers: { "Idempotency-Replayed": "true" } });
      }
      const rule = store.recurringRules.find((candidate) => candidate.id === params.ruleId);
      if (rule === undefined) {
        return response(404).json(
          mockProblem(404, "common.not_found", "Recurring rule not found.")
        );
      }
      const body = await request.json();
      if (body === undefined) {
        return response(422).json(
          mockProblem(422, "common.validation_failed", "Request body is required.")
        );
      }
      if (body.template !== undefined) {
        const { assetId, ...template } = body.template;
        if (assetId === null) {
          const { assetId: removedAssetId, ...currentTemplate } = rule.template;
          void removedAssetId;
          rule.template = { ...currentTemplate, ...template };
        } else {
          rule.template = {
            ...rule.template,
            ...template,
            ...(assetId === undefined ? {} : { assetId })
          };
        }
      }
      if (body.rrule !== undefined) rule.rrule = body.rrule;
      if (body.isPaused !== undefined) rule.isPaused = body.isPaused;
      if (body.autoPost !== undefined) rule.autoPost = body.autoPost;
      rule.updatedAt = new Date().toISOString();
      store.idempotency.recurringRules.set(key, rule);
      return response(200).json(rule);
    })
  ];
}

function recurringStats(store: MockStore): RecurringStatsDto {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const twelveMonthWindowEnd = new Date(now);
  twelveMonthWindowEnd.setUTCFullYear(twelveMonthWindowEnd.getUTCFullYear() + 1);
  const activeRules = store.recurringRules.filter((rule) => !rule.isPaused);
  const expenseAmounts: number[] = [];
  const incomeAmounts: number[] = [];
  const annualExpenseAmounts: number[] = [];
  const annualIncomeAmounts: number[] = [];
  const ruleProjections: RecurringStatsDto["twelveMonthForecast"]["ruleProjections"] = [];
  const categoryTotals = new Map<string, { amountMinor: number; transactionCount: number }>();
  let upcomingTransactionCount = 0;
  let annualTransactionCount = 0;

  for (const rule of activeRules) {
    if (rule.nextRunAt === null || rule.startAt === null) continue;
    const startAt = new Date(rule.startAt);
    const storedNextRunAt = new Date(rule.nextRunAt);
    let occurrence: Date | null =
      storedNextRunAt.getTime() >= now.getTime()
        ? storedNextRunAt
        : computeNextOccurrence(rule.rrule, startAt, new Date(now.getTime() - 1));
    const projectedAmounts: number[] = [];
    let annualOccurrenceCount = 0;
    while (occurrence !== null && occurrence.getTime() < twelveMonthWindowEnd.getTime()) {
      if (occurrence.getTime() >= now.getTime()) {
        annualTransactionCount += 1;
        annualOccurrenceCount += 1;
        projectedAmounts.push(rule.template.amountMinor);
        const isWithinThirtyDays = occurrence.getTime() <= windowEnd.getTime();
        if (rule.template.type === "income") {
          annualIncomeAmounts.push(rule.template.amountMinor);
          if (isWithinThirtyDays) {
            upcomingTransactionCount += 1;
            incomeAmounts.push(rule.template.amountMinor);
          }
        } else {
          annualExpenseAmounts.push(rule.template.amountMinor);
          if (isWithinThirtyDays) {
            upcomingTransactionCount += 1;
            expenseAmounts.push(rule.template.amountMinor);
            const key = rule.template.categoryId ?? "uncategorized";
            const current = categoryTotals.get(key);
            categoryTotals.set(key, {
              amountMinor: sumMinorAmounts([current?.amountMinor ?? 0, rule.template.amountMinor]),
              transactionCount: (current?.transactionCount ?? 0) + 1
            });
          }
        }
      }
      occurrence = computeNextOccurrence(rule.rrule, startAt, occurrence);
    }

    ruleProjections.push({
      recurringRuleId: rule.id,
      description: rule.template.description,
      type: rule.template.type,
      amountMinor: rule.template.amountMinor,
      occurrenceCount: annualOccurrenceCount,
      projectedMinor: sumMinorAmounts(projectedAmounts)
    });
  }

  const upcomingExpenseMinor = sumMinorAmounts(expenseAmounts);
  const upcomingIncomeMinor = sumMinorAmounts(incomeAmounts);
  const annualExpenseMinor = sumMinorAmounts(annualExpenseAmounts);
  const annualIncomeMinor = sumMinorAmounts(annualIncomeAmounts);
  const top = [...categoryTotals.entries()].sort(
    ([leftId, left], [rightId, right]) =>
      compareMoneyDescending(left.amountMinor, right.amountMinor) || leftId.localeCompare(rightId)
  )[0];
  const category = top === undefined ? undefined : findCategory(store, top[0]);

  return {
    forecastDays: 30,
    totalRules: store.recurringRules.length,
    activeRules: activeRules.length,
    pausedRules: store.recurringRules.length - activeRules.length,
    upcomingTransactionCount,
    upcomingExpenseMinor,
    upcomingIncomeMinor,
    upcomingNetMinor: sumMinorAmounts([upcomingIncomeMinor, -upcomingExpenseMinor]),
    topSpendingCategory:
      top === undefined
        ? null
        : {
            ...(category === undefined ? {} : { categoryId: category.id }),
            name: category?.name ?? "Uncategorized",
            ...(category?.color === undefined ? {} : { color: category.color }),
            ...(category?.icon === undefined ? {} : { icon: category.icon }),
            amountMinor: top[1].amountMinor,
            transactionCount: top[1].transactionCount
          },
    twelveMonthForecast: {
      forecastMonths: 12,
      transactionCount: annualTransactionCount,
      expenseMinor: annualExpenseMinor,
      incomeMinor: annualIncomeMinor,
      netMinor: sumMinorAmounts([annualIncomeMinor, -annualExpenseMinor]),
      monthlyExpenseAverageMinor: divideMinorAmount(annualExpenseMinor, 12),
      ruleProjections: ruleProjections.sort(compareRuleProjections)
    }
  };
}

function compareRuleProjections(
  left: RecurringStatsDto["twelveMonthForecast"]["ruleProjections"][number],
  right: RecurringStatsDto["twelveMonthForecast"]["ruleProjections"][number]
): number {
  if (left.type !== right.type) return left.type === "expense" ? -1 : 1;
  return (
    compareMoneyDescending(left.projectedMinor, right.projectedMinor) ||
    left.description.localeCompare(right.description) ||
    left.recurringRuleId.localeCompare(right.recurringRuleId)
  );
}

function compareMoneyDescending(left: number, right: number): number {
  if (left === right) return 0;
  return left > right ? -1 : 1;
}

type CadenceBucket = "daily" | "weekly" | "monthly" | "yearly" | "custom";

const CADENCE_LABEL: Readonly<Record<CadenceBucket, string>> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
  custom: "Custom"
};

function detectCadenceBucket(rrule: string): CadenceBucket {
  if (/FREQ=DAILY/i.test(rrule)) return "daily";
  if (/FREQ=WEEKLY/i.test(rrule)) return "weekly";
  if (/FREQ=MONTHLY/i.test(rrule)) return "monthly";
  if (/FREQ=YEARLY/i.test(rrule)) return "yearly";
  return "custom";
}

function recurringOverview(store: MockStore) {
  const now = new Date();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const thirtyDayEnd = new Date(now.getTime() + 30 * oneDayMs);
  const sevenDayEnd = new Date(now.getTime() + 7 * oneDayMs);
  const stats = recurringStats(store);
  const activeAccounts = store.accounts.filter((a) => !a.isArchived);
  const activeCategories = store.categories.filter((c) => !c.isArchived);
  const ruleById = new Map(store.recurringRules.map((r) => [r.id, r]));

  const upcoming = [];
  const due7dExpenses: number[] = [];
  const due7dIncomes: number[] = [];
  let dueNext7dCount = 0;

  for (const rule of store.recurringRules) {
    if (rule.isPaused || rule.nextRunAt === null || rule.startAt === null) continue;
    const startAt = new Date(rule.startAt);
    const storedNext = new Date(rule.nextRunAt);
    let occurrence: Date | null =
      storedNext.getTime() >= now.getTime()
        ? storedNext
        : computeNextOccurrence(rule.rrule, startAt, new Date(now.getTime() - 1));
    while (occurrence !== null && occurrence.getTime() <= thirtyDayEnd.getTime()) {
      if (occurrence.getTime() >= now.getTime()) {
        const account = findAccount(store, rule.template.accountId);
        const category =
          rule.template.categoryId === undefined
            ? undefined
            : findCategory(store, rule.template.categoryId);
        upcoming.push({
          recurringRuleId: rule.id,
          description: rule.template.description,
          type: rule.template.type,
          amountMinor: rule.template.amountMinor,
          dueAt: occurrence.toISOString(),
          daysUntil: Math.max(0, Math.floor((occurrence.getTime() - now.getTime()) / oneDayMs)),
          accountId: rule.template.accountId,
          accountName: account?.name ?? null,
          ...(rule.template.categoryId === undefined
            ? {}
            : { categoryId: rule.template.categoryId }),
          categoryName: category?.name ?? null,
          ...(category?.color === undefined ? {} : { categoryColor: category.color }),
          autoPost: rule.autoPost
        });
        if (occurrence.getTime() <= sevenDayEnd.getTime()) {
          dueNext7dCount += 1;
          if (rule.template.type === "income") due7dIncomes.push(rule.template.amountMinor);
          else due7dExpenses.push(rule.template.amountMinor);
        }
      }
      occurrence = computeNextOccurrence(rule.rrule, startAt, occurrence);
    }
  }

  upcoming.sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));

  const annualExpenseTotal = stats.twelveMonthForecast.expenseMinor;
  const cadenceBuckets = new Map<CadenceBucket, { rulesCount: number; annualAmounts: number[] }>();
  const categoryBuckets = new Map<
    string,
    {
      categoryId: string | undefined;
      name: string;
      color: string | undefined;
      icon: string | undefined;
      rulesCount: number;
      annualAmounts: number[];
    }
  >();

  for (const proj of stats.twelveMonthForecast.ruleProjections) {
    if (proj.type !== "expense" || proj.projectedMinor <= 0) continue;
    const rule = ruleById.get(proj.recurringRuleId);
    if (rule === undefined) continue;
    const cadence = detectCadenceBucket(rule.rrule);
    const cBucket = cadenceBuckets.get(cadence) ?? { rulesCount: 0, annualAmounts: [] };
    cBucket.rulesCount += 1;
    cBucket.annualAmounts.push(proj.projectedMinor);
    cadenceBuckets.set(cadence, cBucket);

    const catKey = rule.template.categoryId ?? "uncategorized";
    const category =
      rule.template.categoryId === undefined
        ? undefined
        : findCategory(store, rule.template.categoryId);
    const catBucket = categoryBuckets.get(catKey) ?? {
      categoryId: rule.template.categoryId,
      name: category?.name ?? "Uncategorized",
      color: category?.color,
      icon: category?.icon,
      rulesCount: 0,
      annualAmounts: []
    };
    catBucket.rulesCount += 1;
    catBucket.annualAmounts.push(proj.projectedMinor);
    categoryBuckets.set(catKey, catBucket);
  }

  const cadenceMix = [...cadenceBuckets.entries()]
    .map(([cadence, bucket]) => {
      const annualExpenseMinor = sumMinorAmounts(bucket.annualAmounts);
      return {
        cadence,
        label: CADENCE_LABEL[cadence],
        rulesCount: bucket.rulesCount,
        annualExpenseMinor,
        monthlyEquivalentMinor: divideMinorAmount(annualExpenseMinor, 12),
        sharePct:
          annualExpenseTotal > 0
            ? Math.round((annualExpenseMinor / annualExpenseTotal) * 1000) / 10
            : 0
      };
    })
    .sort((a, b) => b.annualExpenseMinor - a.annualExpenseMinor);

  const categoryMix = [...categoryBuckets.values()]
    .map((bucket) => {
      const annualExpenseMinor = sumMinorAmounts(bucket.annualAmounts);
      return {
        ...(bucket.categoryId === undefined ? {} : { categoryId: bucket.categoryId }),
        name: bucket.name,
        ...(bucket.color === undefined ? {} : { color: bucket.color }),
        ...(bucket.icon === undefined ? {} : { icon: bucket.icon }),
        rulesCount: bucket.rulesCount,
        annualExpenseMinor,
        monthlyEquivalentMinor: divideMinorAmount(annualExpenseMinor, 12),
        sharePct:
          annualExpenseTotal > 0
            ? Math.round((annualExpenseMinor / annualExpenseTotal) * 1000) / 10
            : 0
      };
    })
    .sort((a, b) => b.annualExpenseMinor - a.annualExpenseMinor);

  return {
    summary: {
      monthlyCommitmentMinor: stats.twelveMonthForecast.monthlyExpenseAverageMinor,
      annualizedCostMinor: stats.twelveMonthForecast.expenseMinor,
      annualizedIncomeMinor: stats.twelveMonthForecast.incomeMinor,
      dueNext7dCount,
      dueNext7dExpenseMinor: sumMinorAmounts(due7dExpenses),
      dueNext7dIncomeMinor: sumMinorAmounts(due7dIncomes),
      detectedStreamsCount: 0,
      pendingReconciliationsCount: 0
    },
    stats,
    rules: store.recurringRules,
    reconciliations: [],
    detectedStreams: { items: [], nextCursor: null },
    accounts: activeAccounts,
    categories: activeCategories,
    upcoming,
    cadenceMix,
    categoryMix
  };
}
