import type { BudgetOverview as BudgetOverviewData } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { Money } from "@/components/ui/money";
import { StatCard, StatCardLabel } from "@/components/ui/stat-card";

type BudgetOverviewProps = Readonly<{
  overview: BudgetOverviewData;
}>;

export function BudgetOverview({ overview }: BudgetOverviewProps): ReactNode {
  const isOver = overview.remainingMinor < 0;
  const facts = [
    {
      label: "Planned",
      value: overview.plannedMinor,
      tone: "neutral" as const,
      spotlightColor: "var(--color-chart-1)"
    },
    {
      label: "Spent in budgeted categories",
      value: overview.spentInBudgetedCategoriesMinor,
      tone: "neutral" as const,
      spotlightColor: "var(--color-warning)"
    },
    {
      label: isOver ? "Over planned amount" : "Remaining",
      value: Math.abs(overview.remainingMinor),
      tone: isOver ? ("expense" as const) : ("income" as const),
      spotlightColor: isOver ? "var(--color-expense)" : "var(--color-income)"
    },
    {
      label: "Unbudgeted spending",
      value: overview.unbudgetedSpentMinor,
      tone: "neutral" as const,
      spotlightColor: "var(--color-chart-4)"
    }
  ] as const;

  return (
    <section aria-labelledby="budget-overview-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="budget-overview-title" className="text-lg font-bold tracking-tight text-foreground">
          This month
        </h2>
        <span className="tnum rounded-full border border-line bg-surface-muted/60 px-3 py-1 font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          {overview.activeBudgetCount} active
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {facts.map((fact) => (
          <StatCard key={fact.label} as="div" padding="sm" spotlightColor={fact.spotlightColor}>
            <StatCardLabel className="min-h-7 leading-snug">{fact.label}</StatCardLabel>
            <Money minor={fact.value} variant={fact.tone} size="lg" className="mt-2 block" />
          </StatCard>
        ))}
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-foreground-muted">
        Unbudgeted spending includes posted expenses in categories without an active budget,
        including Uncategorized.
      </p>
    </section>
  );
}
