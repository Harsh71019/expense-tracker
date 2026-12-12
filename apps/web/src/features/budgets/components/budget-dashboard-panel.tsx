import type { BudgetPage } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Money } from "@/components/ui/money";

import { budgetStatusLabel } from "../model/presentation";

type BudgetDashboardPanelProps = Readonly<{
  page: BudgetPage | null;
}>;

export function BudgetDashboardPanel({ page }: BudgetDashboardPanelProps): ReactNode {
  if (page === null || page.overview.activeBudgetCount === 0) {
    return (
      <SpotlightCard
        as="section"
        spotlightColor="var(--color-warning)"
        spotlightSize={440}
        className="p-5 sm:p-6"
      >
        <p className="font-mono text-2xs font-bold tracking-[0.16em] text-accent uppercase">
          Monthly planning
        </p>
        <h2 className="mt-1.5 text-lg font-bold tracking-tight text-foreground">Monthly budgets</h2>
        <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
          Set optional category limits and compare them with posted spending.
        </p>
        <Link
          href="/budgets"
          className="mt-4 inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-elevated px-4 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:text-accent"
        >
          Set up budgets →
        </Link>
      </SpotlightCard>
    );
  }

  const attention = page.items
    .filter((item) => item.isEffective && item.state !== "under")
    .slice(0, 3);
  const ratioPct =
    page.overview.plannedMinor > 0
      ? Math.min(
          100,
          Math.round(
            (page.overview.spentInBudgetedCategoriesMinor / page.overview.plannedMinor) * 100
          )
        )
      : 0;

  return (
    <SpotlightCard
      as="section"
      spotlightColor="var(--color-warning)"
      spotlightSize={440}
      className="p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-2xs font-bold tracking-[0.16em] text-accent uppercase">
            Monthly planning
          </p>
          <h2 className="mt-1.5 text-lg font-bold tracking-tight text-foreground">
            Monthly budgets
          </h2>
        </div>
        <Link
          href="/budgets"
          className="rounded-full border border-line bg-surface-muted/60 px-3.5 py-1 text-xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:text-foreground"
        >
          View all →
        </Link>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Planned
          </p>
          <Money minor={page.overview.plannedMinor} size="md" className="mt-1.5 block" />
        </div>
        <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Spent
          </p>
          <Money
            minor={page.overview.spentInBudgetedCategoriesMinor}
            size="md"
            className="mt-1.5 block"
          />
        </div>
      </div>
      <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${
            ratioPct >= 95 ? "bg-expense" : ratioPct >= 75 ? "bg-warning" : "bg-income"
          }`}
          style={{ width: `${Math.max(2, ratioPct)}%` }}
        />
      </div>
      {attention.length === 0 ? (
        <p className="mt-4 text-sm text-foreground-muted">No category is near its monthly limit.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {attention.map((item) => (
            <li
              key={item.budget.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/35 px-3 py-2 text-sm"
            >
              <span className="truncate font-medium text-foreground">{item.category.name}</span>
              <span className="shrink-0 rounded-full border border-expense/25 bg-expense/10 px-2.5 py-0.5 font-mono text-2xs font-semibold text-expense">
                {budgetStatusLabel(item.state)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SpotlightCard>
  );
}
