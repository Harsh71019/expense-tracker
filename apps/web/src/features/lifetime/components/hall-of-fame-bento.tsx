"use client";

import {
  formatSignedCompactMinor,
  type LifetimeCategoryStat,
  type LifetimeHabitStat,
  type LifetimeRecords
} from "@treasury-ops/shared";
import { Award, Calendar, Flame, Repeat, Trophy } from "lucide-react";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

function formatMonthLabel(month: string): string {
  const [yPart, mPart] = month.split("-");
  const date = new Date(Date.UTC(Number(yPart), Number(mPart) - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(date);
}

function formatDateShort(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

export type HallOfFameBentoProps = Readonly<{
  topCategories: readonly LifetimeCategoryStat[];
  mostFrequentCategories: readonly LifetimeHabitStat[];
  records: LifetimeRecords;
}>;

export function HallOfFameBento({
  topCategories,
  mostFrequentCategories,
  records
}: HallOfFameBentoProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const maxCategoryMinor = topCategories[0]?.amountMinor ?? 1;

  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-2">
      {/* Left: All-Time Top Spending Categories */}
      <SpotlightCard
        spotlightColor="var(--color-expense)"
        spotlightSize={420}
        className="flex h-full flex-col gap-4 p-5 sm:p-6"
      >
        <div>
          <p className="mb-1 font-mono text-2xs font-semibold tracking-[0.14em] text-expense uppercase">
            Lifetime Outflows
          </p>
          <h2 className="text-lg font-bold tracking-tight text-foreground">
            Biggest all-time categories
          </h2>
          <p className="mt-0.5 text-sm text-foreground-muted">
            Top root consumption categories across your entire history (investments excluded).
          </p>
        </div>

        {topCategories.length === 0 ? (
          <div className="grid min-h-[200px] place-items-center text-sm text-foreground-muted">
            No consumption spending recorded yet
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {topCategories.map((cat, idx) => {
              const barPct =
                maxCategoryMinor > 0 ? Math.max(4, (cat.amountMinor / maxCategoryMinor) * 100) : 0;
              return (
                <li key={cat.categoryId ?? `uncat-${idx}`} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                      <span className="w-4 font-mono text-2xs text-foreground-muted">
                        {idx + 1}.
                      </span>
                      <span className="truncate">{cat.name}</span>
                      <span className="shrink-0 font-mono text-2xs text-foreground-muted">
                        {cat.txnCount.toLocaleString("en-IN")} txns
                      </span>
                    </span>
                    <span className="tnum shrink-0 font-mono font-semibold text-foreground">
                      {fmtCompact(cat.amountMinor)}{" "}
                      <span className="font-normal text-foreground-muted">
                        (
                        {cat.pctOfSpent >= 10
                          ? Math.round(cat.pctOfSpent)
                          : cat.pctOfSpent.toFixed(1)}
                        %)
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: cat.color ?? "var(--color-expense)"
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SpotlightCard>

      {/* Right: All-Time Records + Most Frequent Habits */}
      <div className="flex flex-col gap-6">
        <SpotlightCard
          spotlightColor="var(--color-accent)"
          spotlightSize={380}
          className="flex flex-col gap-4 p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="mb-1 font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
                Hall of Fame
              </p>
              <h2 className="text-lg font-bold tracking-tight text-foreground">Personal records</h2>
            </div>
            <Trophy className="h-5 w-5 text-accent" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface-muted/35 p-3.5">
              <div className="flex items-center gap-1.5 font-mono text-2xs text-foreground-muted uppercase">
                <Award className="h-3.5 w-3.5 text-income" aria-hidden="true" />
                Best Earning Year
              </div>
              <p className="tnum mt-1.5 text-lg font-bold text-foreground">
                {records.bestEarningYear !== null
                  ? fmtCompact(records.bestEarningYear.amountMinor)
                  : "—"}
              </p>
              <p className="mt-0.5 font-mono text-2xs text-income">
                {records.bestEarningYear !== null ? `Year ${records.bestEarningYear.year}` : "—"}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface-muted/35 p-3.5">
              <div className="flex items-center gap-1.5 font-mono text-2xs text-foreground-muted uppercase">
                <Award className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Best Savings Year
              </div>
              <p className="tnum mt-1.5 text-lg font-bold text-foreground">
                {records.bestSavingsYear !== null
                  ? fmtCompact(records.bestSavingsYear.savedMinor)
                  : "—"}
              </p>
              <p className="mt-0.5 font-mono text-2xs text-accent">
                {records.bestSavingsYear !== null
                  ? `Year ${records.bestSavingsYear.year}${
                      records.bestSavingsYear.savingsRatePct !== null
                        ? ` · ${Math.round(records.bestSavingsYear.savingsRatePct)}% kept`
                        : ""
                    }`
                  : "—"}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface-muted/35 p-3.5">
              <div className="flex items-center gap-1.5 font-mono text-2xs text-foreground-muted uppercase">
                <Calendar className="h-3.5 w-3.5 text-income" aria-hidden="true" />
                Peak Earning Month
              </div>
              <p className="tnum mt-1.5 text-lg font-bold text-foreground">
                {records.bestEarningMonth !== null
                  ? fmtCompact(records.bestEarningMonth.amountMinor)
                  : "—"}
              </p>
              <p className="mt-0.5 font-mono text-2xs text-foreground-muted">
                {records.bestEarningMonth !== null
                  ? formatMonthLabel(records.bestEarningMonth.month)
                  : "—"}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface-muted/35 p-3.5">
              <div className="flex items-center gap-1.5 font-mono text-2xs text-foreground-muted uppercase">
                <Flame className="h-3.5 w-3.5 text-expense" aria-hidden="true" />
                Biggest Spend Month
              </div>
              <p className="tnum mt-1.5 text-lg font-bold text-foreground">
                {records.biggestExpenseMonth !== null
                  ? fmtCompact(records.biggestExpenseMonth.amountMinor)
                  : "—"}
              </p>
              <p className="mt-0.5 font-mono text-2xs text-foreground-muted">
                {records.biggestExpenseMonth !== null
                  ? formatMonthLabel(records.biggestExpenseMonth.month)
                  : "—"}
              </p>
            </div>
          </div>

          {records.biggestSingleExpense !== null ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/25 px-3.5 py-2.5 text-xs">
              <div className="min-w-0 flex-1">
                <span className="font-mono text-2xs text-foreground-muted uppercase">
                  Largest Single Outflow ·{" "}
                </span>
                <span className="font-medium text-foreground">
                  {records.biggestSingleExpense.categoryName}
                </span>
                <span className="text-foreground-muted">
                  {" "}
                  ({formatDateShort(records.biggestSingleExpense.occurredAt)})
                </span>
              </div>
              <span className="tnum shrink-0 font-mono font-bold text-expense">
                {fmtCompact(records.biggestSingleExpense.amountMinor)}
              </span>
            </div>
          ) : null}
        </SpotlightCard>

        {/* Most Frequent Habits */}
        <SpotlightCard
          spotlightColor="var(--color-chart-4)"
          spotlightSize={380}
          className="flex flex-1 flex-col gap-3.5 p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="mb-1 font-mono text-2xs font-semibold tracking-[0.14em] text-[var(--color-chart-4)] uppercase">
                Frequency Leaders
              </p>
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Your most frequent habits
              </h2>
            </div>
            <Repeat className="h-4 w-4 text-[var(--color-chart-4)]" aria-hidden="true" />
          </div>

          {mostFrequentCategories.length === 0 ? (
            <p className="text-xs text-foreground-muted">No categorized habits yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {mostFrequentCategories.map((habit) => (
                <div
                  key={habit.categoryId ?? habit.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/30 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{habit.name}</p>
                    <p className="tnum mt-0.5 text-2xs text-foreground-muted">
                      {habit.txnCount.toLocaleString("en-IN")}× · {fmtCompact(habit.avgTxnMinor)}{" "}
                      avg
                    </p>
                  </div>
                  <span className="tnum shrink-0 font-mono text-xs font-semibold text-foreground">
                    {fmtCompact(habit.amountMinor)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SpotlightCard>
      </div>
    </div>
  );
}
