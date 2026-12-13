import { Injectable } from "@nestjs/common";
import {
  computeNextOccurrence,
  divideMinorAmount,
  RecurringOverviewSchema,
  sumMinorAmounts,
  type RecurringCadenceBucket,
  type RecurringCadenceMixItem,
  type RecurringCategoryMixItem,
  type RecurringOverview,
  type RecurringRule,
  type RecurringUpcomingItem
} from "@treasury-ops/shared";

import { AccountRepository } from "../accounts/account.repository.js";
import { CategoryRepository } from "../categories/category.repository.js";
import { RecurringReconciliationService } from "../recurring/recurring-reconciliation.service.js";
import { RecurringRuleRepository } from "../recurring/recurring-rule.repository.js";
import { calculateRecurringStats } from "../recurring/recurring-stats.service.js";
import { RecurringDetectionRepository } from "./recurring-detection.repository.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const THIRTY_DAYS = 30;
const SEVEN_DAYS = 7;

const CADENCE_LABELS: Readonly<Record<RecurringCadenceBucket, string>> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
  custom: "Custom"
};

@Injectable()
export class RecurringOverviewService {
  constructor(
    private readonly rules: RecurringRuleRepository,
    private readonly accounts: AccountRepository,
    private readonly categories: CategoryRepository,
    private readonly reconciliations: RecurringReconciliationService,
    private readonly detections: RecurringDetectionRepository
  ) {}

  async getOverview(userId: string): Promise<RecurringOverview> {
    const now = new Date();
    const [rules, accounts, categories, reconciliations, detectedStreams] = await Promise.all([
      this.rules.list(userId),
      this.accounts.list(userId),
      this.categories.list(userId),
      this.reconciliations.listPending(userId),
      this.detections.listForReview(userId, { limit: 50 })
    ]);

    const stats = calculateRecurringStats(rules, categories, now);
    const accountById = new Map(accounts.map((account) => [account.id, account]));
    const categoryById = new Map(categories.map((category) => [category.id, category]));
    const ruleById = new Map(rules.map((rule) => [rule.id, rule]));

    const activeRules = rules.filter((rule) => !rule.isPaused);
    const thirtyDayEnd = new Date(now.getTime() + THIRTY_DAYS * ONE_DAY_MS);
    const sevenDayEnd = new Date(now.getTime() + SEVEN_DAYS * ONE_DAY_MS);

    const upcoming: RecurringUpcomingItem[] = [];
    const due7dExpenses: number[] = [];
    const due7dIncomes: number[] = [];
    let dueNext7dCount = 0;

    for (const rule of activeRules) {
      let occurrence: Date | null = firstOccurrenceAtOrAfter(rule, now);
      while (occurrence !== null && occurrence.getTime() <= thirtyDayEnd.getTime()) {
        if (occurrence.getTime() >= now.getTime()) {
          const daysUntil = Math.max(
            0,
            Math.floor((occurrence.getTime() - now.getTime()) / ONE_DAY_MS)
          );
          const account = accountById.get(rule.template.accountId);
          const category =
            rule.template.categoryId === undefined
              ? undefined
              : categoryById.get(rule.template.categoryId);

          upcoming.push({
            recurringRuleId: rule.id,
            description: rule.template.description,
            type: rule.template.type,
            amountMinor: rule.template.amountMinor,
            dueAt: occurrence,
            daysUntil,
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
            if (rule.template.type === "income") {
              due7dIncomes.push(rule.template.amountMinor);
            } else {
              due7dExpenses.push(rule.template.amountMinor);
            }
          }
        }
        occurrence = computeNextOccurrence(rule.rrule, rule.startAt, occurrence);
      }
    }

    upcoming.sort(
      (a, b) =>
        a.dueAt.getTime() - b.dueAt.getTime() ||
        b.amountMinor - a.amountMinor ||
        a.description.localeCompare(b.description)
    );

    const annualExpenseTotal = stats.twelveMonthForecast.expenseMinor;
    const cadenceBuckets = new Map<
      RecurringCadenceBucket,
      { rulesCount: number; annualAmounts: number[] }
    >();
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

    for (const projection of stats.twelveMonthForecast.ruleProjections) {
      if (projection.type !== "expense" || projection.projectedMinor <= 0) continue;
      const rule = ruleById.get(projection.recurringRuleId);
      if (rule === undefined) continue;

      const cadence = detectCadence(rule.rrule);
      const cadenceBucket = cadenceBuckets.get(cadence) ?? { rulesCount: 0, annualAmounts: [] };
      cadenceBucket.rulesCount += 1;
      cadenceBucket.annualAmounts.push(projection.projectedMinor);
      cadenceBuckets.set(cadence, cadenceBucket);

      const catKey = rule.template.categoryId ?? "uncategorized";
      const category =
        rule.template.categoryId === undefined
          ? undefined
          : categoryById.get(rule.template.categoryId);
      const catBucket = categoryBuckets.get(catKey) ?? {
        categoryId: rule.template.categoryId,
        name: category?.name ?? "Uncategorized",
        color: category?.color,
        icon: category?.icon,
        rulesCount: 0,
        annualAmounts: []
      };
      catBucket.rulesCount += 1;
      catBucket.annualAmounts.push(projection.projectedMinor);
      categoryBuckets.set(catKey, catBucket);
    }

    const cadenceMix: RecurringCadenceMixItem[] = [...cadenceBuckets.entries()]
      .map(([cadence, bucket]) => {
        const annualExpenseMinor = sumMinorAmounts(bucket.annualAmounts);
        return {
          cadence,
          label: CADENCE_LABELS[cadence],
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

    const categoryMix: RecurringCategoryMixItem[] = [...categoryBuckets.values()]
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

    return RecurringOverviewSchema.parse({
      summary: {
        monthlyCommitmentMinor: stats.twelveMonthForecast.monthlyExpenseAverageMinor,
        annualizedCostMinor: stats.twelveMonthForecast.expenseMinor,
        annualizedIncomeMinor: stats.twelveMonthForecast.incomeMinor,
        dueNext7dCount,
        dueNext7dExpenseMinor: sumMinorAmounts(due7dExpenses),
        dueNext7dIncomeMinor: sumMinorAmounts(due7dIncomes),
        detectedStreamsCount: detectedStreams.items.length,
        pendingReconciliationsCount: reconciliations.length
      },
      stats,
      rules,
      reconciliations,
      detectedStreams,
      accounts,
      categories,
      upcoming,
      cadenceMix,
      categoryMix
    });
  }
}

function firstOccurrenceAtOrAfter(rule: RecurringRule, now: Date): Date | null {
  if (rule.nextRunAt.getTime() >= now.getTime()) return rule.nextRunAt;
  return computeNextOccurrence(rule.rrule, rule.startAt, new Date(now.getTime() - 1));
}

function detectCadence(rrule: string): RecurringCadenceBucket {
  if (/FREQ=DAILY/i.test(rrule)) return "daily";
  if (/FREQ=WEEKLY/i.test(rrule)) return "weekly";
  if (/FREQ=MONTHLY/i.test(rrule)) return "monthly";
  if (/FREQ=YEARLY/i.test(rrule)) return "yearly";
  return "custom";
}
