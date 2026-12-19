"use client";

import {
  formatMinor,
  type Goal,
  type GoalPlan,
  type GoalScenarioAllocation
} from "@treasury-ops/shared";
import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Money, SignedMoney } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { goalVerdict } from "../model/goal-verdict";
import { GoalProgressRing } from "./goal-progress-ring";

type GoalCardProps = Readonly<{
  goal: Goal;
  plan: GoalPlan | undefined;
  accountName: string | undefined;
  allocation?: GoalScenarioAllocation | undefined;
  canMoveUp?: boolean | undefined;
  canMoveDown?: boolean | undefined;
  onMoveUp?: (() => void) | undefined;
  onMoveDown?: (() => void) | undefined;
  onAbandon?: ((goal: Goal) => void) | undefined;
  onContribute?: ((goal: Goal) => void) | undefined;
}>;

const toneClasses = {
  success: "border-income/30 bg-income/10 text-income",
  neutral: "border-accent/30 bg-accent-glow text-accent",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-expense/30 bg-expense/10 text-expense",
  muted: "border-line bg-surface-muted/70 text-foreground-muted"
} as const;

const feasibilityBadgeStyles = {
  feasible: "border-income/30 bg-income/10 text-income",
  delayed: "border-warning/30 bg-warning/10 text-warning",
  at_risk: "border-expense/30 bg-expense/10 text-expense",
  overdue: "border-expense/40 bg-expense/15 text-expense font-bold",
  achieved: "border-accent/30 bg-accent/10 text-accent",
  indeterminate: "border-line bg-surface-muted/70 text-foreground-muted"
} as const;

const feasibilityLabels = {
  feasible: "Feasible",
  delayed: "Delayed",
  at_risk: "At Risk",
  overdue: "Overdue",
  achieved: "Achieved",
  indeterminate: "Pending Forecast"
} as const;

export function GoalCard({
  goal,
  plan,
  accountName,
  allocation,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
  onAbandon,
  onContribute
}: GoalCardProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [menuOpen, setMenuOpen] = useState(false);
  const verdict = goalVerdict(goal, plan, new Date(), allocation);
  const binding =
    goal.fundingMode === "manual_envelope"
      ? "✉️ Manual envelope"
      : goal.fundingMode === "linked_account"
        ? `🏛️ ${accountName ?? "Linked account"}`
        : `#${goal.tag ?? "tagged"}`;

  const spotlightColor =
    goal.status === "achieved" || verdict.tone === "success"
      ? "var(--color-income)"
      : allocation?.status === "at_risk" || allocation?.status === "overdue"
        ? "var(--color-expense)"
        : "var(--color-accent)";

  return (
    <SpotlightCard
      as="article"
      spotlightColor={spotlightColor}
      spotlightSize={380}
      className="flex h-full flex-col justify-between p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 min-[360px]:flex-row min-[360px]:items-start">
        <div className="self-center min-[360px]:self-auto">
          <GoalProgressRing progressMinor={goal.progressMinor} targetMinor={goal.targetMinor} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={`/goals/${goal.id}`}
                className="block truncate text-[17px] font-bold tracking-tight text-foreground transition-colors hover:text-accent"
              >
                {goal.name}
              </Link>
              <p className="mt-1 truncate text-xs font-medium text-foreground-muted">{binding}</p>
            </div>
            {goal.status === "active" && onAbandon !== undefined ? (
              <div className="relative">
                <button
                  type="button"
                  aria-label={`Actions for ${goal.name}`}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                  className="grid h-11 w-11 place-items-center rounded-full text-lg text-foreground-muted transition-colors hover:bg-surface-muted/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  ⋯
                </button>
                {menuOpen ? (
                  <button
                    type="button"
                    onClick={() => onAbandon(goal)}
                    className="glass-card absolute right-0 top-12 z-10 min-h-11 whitespace-nowrap rounded-2xl border-line-strong px-3.5 py-2 text-xs font-semibold text-expense shadow-xl transition-colors hover:bg-expense/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-expense"
                  >
                    Abandon goal
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-1.5">
            <SignedMoney minor={goal.progressMinor} size="lg" />
            <span className="text-xs text-foreground-muted">of</span>
            <Money minor={goal.targetMinor} size="sm" />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex max-w-full rounded-full border px-2.5 py-0.5 font-mono text-2xs leading-relaxed font-bold tracking-wider uppercase ${toneClasses[verdict.tone]}`}
            >
              {verdict.label}
            </span>

            {allocation ? (
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-2xs leading-relaxed font-bold tracking-wider uppercase ${feasibilityBadgeStyles[allocation.status]}`}
              >
                {feasibilityLabels[allocation.status]}
              </span>
            ) : null}
          </div>

          {allocation && allocation.allocatedMonthlyMinor > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface-muted/45 px-3 py-2 text-2xs text-foreground-muted">
              <span>Allocated:</span>
              <span className="tnum font-mono font-semibold text-foreground">
                {privacyMode ? "₹ ••••••" : formatMinor(allocation.allocatedMonthlyMinor)}/mo
              </span>
              {allocation.projectedRange.baselineDate ? (
                <span className="tnum">
                  • Est.{" "}
                  {new Date(
                    allocation.projectedRange.optimisticDate ??
                      allocation.projectedRange.baselineDate
                  ).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}{" "}
                  –{" "}
                  {new Date(
                    allocation.projectedRange.pessimisticDate ??
                      allocation.projectedRange.baselineDate
                  ).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {goal.status === "active" &&
      (onMoveUp !== undefined || onMoveDown !== undefined || onContribute !== undefined) ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-1.5 border-t border-line pt-3">
          {goal.fundingMode === "manual_envelope" && onContribute !== undefined ? (
            <button
              type="button"
              onClick={() => onContribute(goal)}
              className="min-h-10 rounded-full border border-accent/30 bg-accent-glow px-3.5 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              + Deposit
            </button>
          ) : (
            <span />
          )}
          {onMoveUp !== undefined || onMoveDown !== undefined ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canMoveUp}
                onClick={onMoveUp}
                aria-label={`Move ${goal.name} up`}
                className="min-h-10 rounded-full border border-transparent px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line hover:bg-surface-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30"
              >
                ↑ Move up
              </button>
              <button
                type="button"
                disabled={!canMoveDown}
                onClick={onMoveDown}
                aria-label={`Move ${goal.name} down`}
                className="min-h-10 rounded-full border border-transparent px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line hover:bg-surface-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30"
              >
                ↓ Move down
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </SpotlightCard>
  );
}
