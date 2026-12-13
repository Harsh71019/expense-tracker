import type { BudgetProgress } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Money } from "@/components/ui/money";
import { IconGlyph } from "@/features/categories";

import {
  budgetStatusLabel,
  budgetTransactionsHref,
  utilizationPercent
} from "../model/presentation";
import { BudgetMeter } from "./budget-meter";

type BudgetCardProps = Readonly<{
  progress: BudgetProgress;
  month: string;
  onEdit: (progress: BudgetProgress) => void;
  onArchive: (progress: BudgetProgress) => void;
}>;

const statusClasses = {
  under: "border-accent/30 bg-accent-glow text-accent",
  approaching: "border-warning/30 bg-warning/10 text-warning",
  reached: "border-expense/30 bg-expense/10 text-expense"
} as const;

const spotlightByState = {
  under: "var(--color-accent)",
  approaching: "var(--color-warning)",
  reached: "var(--color-expense)"
} as const;

const statusSymbols = {
  under: "✓",
  approaching: "!",
  reached: "↑"
} as const;

export function BudgetCard({ progress, month, onEdit, onArchive }: BudgetCardProps): ReactNode {
  const inactive = !progress.isEffective;
  const over = progress.remainingMinor < 0;
  const color = progress.category.color ?? "currentColor";
  const spotlightColor = inactive ? "var(--color-reversed)" : spotlightByState[progress.state];

  return (
    <SpotlightCard
      as="article"
      spotlightColor={spotlightColor}
      spotlightSize={380}
      className="flex h-full flex-col justify-between p-5 sm:p-6"
    >
      <div>
        <div className="flex items-start gap-3.5">
          <span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line bg-surface-muted/60 text-foreground"
            style={{ color }}
            aria-hidden="true"
          >
            <IconGlyph
              value={progress.category.icon ?? progress.category.name.slice(0, 1)}
              size={20}
            />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold tracking-tight text-foreground">
                  {progress.category.name}
                </h3>
                <p className="mt-0.5 font-mono text-2xs tracking-wider text-foreground-muted uppercase">
                  Exact category · monthly
                </p>
              </div>
              {inactive ? (
                <span className="rounded-full border border-line bg-surface-muted/70 px-2.5 py-0.5 font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
                  Inactive
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-2xs font-bold tracking-wider uppercase ${statusClasses[progress.state]}`}
                >
                  <span aria-hidden="true">{statusSymbols[progress.state]}</span>
                  {budgetStatusLabel(progress.state)}
                </span>
              )}
            </div>
          </div>
        </div>

        {inactive ? (
          <p className="mt-4 rounded-2xl border border-line bg-surface-muted/45 p-3.5 text-sm leading-relaxed text-foreground-muted">
            {progress.category.isArchived
              ? "This category is archived, so its budget is read-only and excluded from totals."
              : "This budget is archived. Save a new monthly limit to restore it."}
          </p>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                  Spent
                </p>
                <Money minor={progress.spentMinor} size="lg" className="mt-1 block" />
              </div>
              <div className="text-right">
                <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                  Monthly limit
                </p>
                <Money minor={progress.budget.limitMinor} size="md" className="mt-1 block" />
              </div>
            </div>
            <div className="mt-4">
              <BudgetMeter progress={progress} />
            </div>
            <div className="mt-4 rounded-2xl border border-line bg-surface-muted/45 p-3.5 text-sm">
              {progress.pace.projectedMonthEndMinor === null ? (
                <p className="text-xs leading-relaxed text-foreground-muted">
                  Month-end projection is unavailable until enough eligible history is available.
                </p>
              ) : (
                <>
                  <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                    Informational month-end projection
                  </p>
                  <Money
                    minor={progress.pace.projectedMonthEndMinor}
                    size="md"
                    className="mt-1.5 block"
                  />
                  <p className="tnum mt-1 text-xs text-foreground-muted">
                    {progress.pace.method === "historical_curve"
                      ? "Based on your historical monthly pace."
                      : "Using linear calendar pacing while history builds."}
                    {` ${utilizationPercent(progress.pace.projectedUtilizationBps ?? 0)}% of this budget.`}
                  </p>
                </>
              )}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 text-xs">
              <span className={over ? "font-semibold text-expense" : "text-foreground-muted"}>
                {over ? "Over by " : "Remaining "}
                <Money
                  minor={Math.abs(progress.remainingMinor)}
                  variant={over ? "expense" : "neutral"}
                  size="sm"
                />
              </span>
              <span className="tnum font-mono text-foreground-muted">
                {utilizationPercent(progress.utilizationBps)}%
              </span>
            </div>
          </>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        <Link
          href={budgetTransactionsHref(progress.category.id, month)}
          className="text-xs font-semibold text-accent transition-colors hover:text-accent-strong"
        >
          View this month&apos;s entries →
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={progress.category.isArchived}
            onClick={() => onEdit(progress)}
            className="min-h-10 rounded-full border border-line-strong bg-surface-muted/50 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40"
          >
            {progress.budget.isArchived ? "Restore" : "Edit"}
          </button>
          {inactive ? null : (
            <button
              type="button"
              onClick={() => onArchive(progress)}
              className="min-h-10 rounded-full px-3.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:bg-expense/10 hover:text-expense focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-expense"
            >
              Archive
            </button>
          )}
        </div>
      </div>
    </SpotlightCard>
  );
}
