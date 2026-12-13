"use client";

import type {
  Account,
  Goal,
  GoalFeasibilityReport,
  GoalPlan,
  GoalScenarioAllocation,
  GoalScenarioType,
  GoalsOverview,
  SafetyBufferState
} from "@treasury-ops/shared";
import { Plus } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, BorderGlow, CountUp } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Money } from "@/components/ui/money";
import { StatCard, StatCardLabel, StatCardValue } from "@/components/ui/stat-card";
import { toast } from "@/lib/toast";

import { useGoalPlan } from "../hooks/use-goal-plan";
import { useAbandonGoal, useGoals, useReorderGoals } from "../hooks/use-goals";
import { useGoalsOverview } from "../hooks/use-goals-overview";
import { AbandonGoalDialog } from "./abandon-goal-dialog";
import { GoalCard } from "./goal-card";
import { GoalContributionDrawer } from "./goal-contribution-drawer";
import { GoalEditorDrawer } from "./goal-editor-drawer";
import { GoalFeasibilityStudio } from "./goal-feasibility-studio";
import { GoalsKpiStrip } from "./goals-kpi-strip";
import { GoalsTimelinePanel } from "./goals-timeline-panel";

type GoalManagerProps = Readonly<{
  initialActive: Goal[];
  initialAchieved: Goal[];
  initialPlans: GoalPlan[];
  accounts: Account[];
  feasibility?: GoalFeasibilityReport | null | undefined;
  safetyBuffer?: SafetyBufferState | null | undefined;
  initialOverview?: GoalsOverview | null | undefined;
}>;

type ActiveGoalCardProps = Readonly<{
  goal: Goal;
  hydratedPlan: GoalPlan | undefined;
  accountName: string | undefined;
  allocation?: GoalScenarioAllocation | undefined;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onAbandon: (goal: Goal) => void;
  onContribute: (goal: Goal) => void;
}>;

function ActiveGoalCard({
  goal,
  hydratedPlan,
  accountName,
  allocation,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onAbandon,
  onContribute
}: ActiveGoalCardProps): ReactNode {
  const plan = useGoalPlan(goal.id, hydratedPlan);
  return (
    <GoalCard
      goal={goal}
      plan={hydratedPlan ?? plan.data}
      accountName={accountName}
      allocation={allocation}
      canMoveUp={canMoveUp}
      canMoveDown={canMoveDown}
      onMoveUp={onMoveUp}
      onMoveDown={onMoveDown}
      onAbandon={onAbandon}
      onContribute={onContribute}
    />
  );
}

export function GoalManager({
  initialActive,
  initialAchieved,
  initialPlans,
  accounts,
  feasibility = null,
  safetyBuffer = null,
  initialOverview
}: GoalManagerProps): ReactNode {
  const overviewQuery = useGoalsOverview(initialOverview);
  const overview = overviewQuery.data ?? initialOverview ?? undefined;

  const activeQuery = useGoals("active", overview?.active ?? initialActive);
  const achievedQuery = useGoals("achieved", overview?.achieved ?? initialAchieved);
  const reorder = useReorderGoals();
  const abandon = useAbandonGoal();
  const [createOpen, setCreateOpen] = useState(false);
  const [achievedOpen, setAchievedOpen] = useState(false);
  const [abandonTarget, setAbandonTarget] = useState<Goal>();
  const [contributeTarget, setContributeTarget] = useState<Goal>();
  const [searchQuery, setSearchQuery] = useState("");
  const [order, setOrder] = useState(() =>
    (overview?.active ?? initialActive).map((goal) => goal.id)
  );
  const [selectedScenarioType, setSelectedScenarioType] =
    useState<GoalScenarioType>("priority_order");

  const active = overview?.active ?? activeQuery.data ?? initialActive;
  const achieved = overview?.achieved ?? achievedQuery.data ?? initialAchieved;
  const plans = overview?.plans ?? initialPlans;
  const effectiveAccounts = overview?.accounts ?? accounts;
  const effectiveFeasibility = overview?.feasibility ?? feasibility;
  const effectiveSafetyBuffer = overview?.safetyBuffer ?? safetyBuffer;

  const currentScenario =
    effectiveFeasibility?.scenarios.find((s) => s.scenarioType === selectedScenarioType) ??
    effectiveFeasibility?.scenarios[0];
  const scenarioAllocationsMap = new Map(
    currentScenario?.allocations.map((a) => [a.goalId, a]) ?? []
  );

  const totalTargetMinor = active.reduce((acc, goal) => acc + goal.targetMinor, 0);
  const totalSavedMinor = active.reduce((acc, goal) => acc + Math.max(0, goal.progressMinor), 0);
  const overallPercentage =
    totalTargetMinor > 0
      ? Math.min(100, Math.round((totalSavedMinor / totalTargetMinor) * 100))
      : 0;

  useEffect(() => {
    setOrder((current) => {
      const currentSet = new Set(current);
      const liveIds = active.map((goal) => goal.id);
      const preserved = current.filter((id) => liveIds.includes(id));
      const added = liveIds.filter((id) => !currentSet.has(id));
      return [...preserved, ...added];
    });
  }, [active]);

  const activeById = new Map(active.map((goal) => [goal.id, goal]));
  let orderedActive = order
    .map((id) => activeById.get(id))
    .filter((goal): goal is Goal => goal !== undefined);

  if (searchQuery.trim() !== "") {
    const q = searchQuery.toLowerCase().trim();
    orderedActive = orderedActive.filter((goal) => goal.name.toLowerCase().includes(q));
  }

  const accountById = new Map(effectiveAccounts.map((account) => [account.id, account.name]));

  async function move(index: number, delta: -1 | 1): Promise<void> {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= order.length) return;
    const next = [...order];
    const currentId = next[index];
    const targetId = next[nextIndex];
    if (currentId === undefined || targetId === undefined) return;
    next[index] = targetId;
    next[nextIndex] = currentId;
    setOrder(next);
    try {
      await reorder.mutateAsync({ goalIds: next });
    } catch {
      setOrder(order);
      toast.error("Could not reorder goals");
    }
  }

  async function confirmAbandon(): Promise<void> {
    if (abandonTarget === undefined) return;
    try {
      await abandon.mutateAsync(abandonTarget.id);
      setAbandonTarget(undefined);
      toast.success("Goal abandoned");
    } catch {
      toast.error("Could not abandon this goal");
    }
  }

  return (
    <section className="space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Planning · Savings
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Goals &amp; milestones
            </h1>
          </div>

          <Button type="button" className="rounded-full" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1 h-4 w-4" /> New goal
          </Button>
        </div>
      </BorderGlow>

      {overview !== undefined ? (
        <>
          <GoalsKpiStrip summary={overview.summary} />
          <GoalsTimelinePanel timeline={overview.timeline} />
        </>
      ) : active.length > 0 ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <StatCard as="div" padding="sm" spotlightColor="var(--color-chart-1)">
            <StatCardLabel>Total Target</StatCardLabel>
            <div className="mt-2.5">
              <Money minor={totalTargetMinor} size="lg" />
            </div>
          </StatCard>
          <StatCard as="div" padding="sm" spotlightColor="var(--color-income)">
            <StatCardLabel>Total Saved</StatCardLabel>
            <div className="mt-2.5">
              <Money minor={totalSavedMinor} size="lg" variant="income" />
            </div>
          </StatCard>
          <StatCard as="div" padding="sm" spotlightColor="var(--color-chart-4)">
            <StatCardLabel>Overall Progress</StatCardLabel>
            <StatCardValue className="text-2xl">
              <CountUp value={overallPercentage} format={(value) => `${Math.round(value)}%`} />
            </StatCardValue>
          </StatCard>
          <StatCard as="div" padding="sm" spotlightColor="var(--color-accent)">
            <StatCardLabel>Active Goals</StatCardLabel>
            <StatCardValue className="text-2xl text-accent">
              <CountUp value={active.length} />
            </StatCardValue>
          </StatCard>
        </div>
      ) : null}

      <GoalFeasibilityStudio
        feasibility={effectiveFeasibility}
        safetyBuffer={effectiveSafetyBuffer}
        activeGoals={active}
        selectedScenarioType={selectedScenarioType}
        onSelectScenarioType={setSelectedScenarioType}
      />

      {active.length > 0 && (
        <div
          className={`glass-card flex flex-wrap items-center gap-3.5 rounded-2xl p-3 transition-all duration-200 ${
            searchQuery.trim() !== "" ? "border-accent/45" : "border-line"
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface-muted/45 px-3.5 transition-colors focus-within:border-accent/60 focus-within:bg-surface-muted/80 focus-within:ring-2 focus-within:ring-accent/20">
            <span className="text-sm font-semibold text-foreground-muted/70" aria-hidden="true">
              ⌕
            </span>
            <input
              value={searchQuery}
              name="goalSearch"
              autoComplete="off"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search goals by target name…"
              aria-label="Search goals"
              className="min-h-10 w-full bg-transparent py-2 text-base text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
            />
            {searchQuery !== "" && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search input"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs text-foreground-muted hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}

      {orderedActive.length === 0 ? (
        <EmptyState
          title="No active goals"
          description="Create a goal and choose how its progress should be measured."
          action={
            <Button type="button" onClick={() => setCreateOpen(true)}>
              Create your first goal
            </Button>
          }
        />
      ) : (
        <AnimatedList className="grid gap-4.5 md:grid-cols-2 xl:grid-cols-3">
          {orderedActive.map((goal, index) => (
            <AnimatedListItem key={goal.id} index={index}>
              <ActiveGoalCard
                goal={goal}
                hydratedPlan={plans.find((plan) => plan.goalId === goal.id)}
                allocation={scenarioAllocationsMap.get(goal.id)}
                accountName={
                  goal.linkedAccountId === undefined
                    ? undefined
                    : accountById.get(goal.linkedAccountId)
                }
                canMoveUp={index > 0}
                canMoveDown={index < orderedActive.length - 1}
                onMoveUp={() => void move(index, -1)}
                onMoveDown={() => void move(index, 1)}
                onAbandon={setAbandonTarget}
                onContribute={setContributeTarget}
              />
            </AnimatedListItem>
          ))}
        </AnimatedList>
      )}

      {achieved.length === 0 ? null : (
        <section className="border-t border-line pt-5">
          <button
            type="button"
            aria-expanded={achievedOpen}
            onClick={() => setAchievedOpen((open) => !open)}
            className="flex min-h-11 w-full items-center justify-between rounded-2xl px-2 py-2 text-left transition-colors hover:bg-surface-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="text-base font-bold tracking-tight text-foreground">
              Achieved{" "}
              <span className="tnum font-mono text-sm text-foreground-muted">
                ({achieved.length})
              </span>
            </span>
            <span className="font-mono text-foreground-muted">{achievedOpen ? "−" : "+"}</span>
          </button>
          {achievedOpen ? (
            <AnimatedList className="mt-3 grid gap-4.5 md:grid-cols-2 xl:grid-cols-3">
              {achieved.map((goal, index) => (
                <AnimatedListItem key={goal.id} index={index}>
                  <GoalCard
                    goal={goal}
                    plan={undefined}
                    accountName={
                      goal.linkedAccountId === undefined
                        ? undefined
                        : accountById.get(goal.linkedAccountId)
                    }
                  />
                </AnimatedListItem>
              ))}
            </AnimatedList>
          ) : null}
        </section>
      )}

      {createOpen ? (
        <GoalEditorDrawer accounts={effectiveAccounts} onClose={() => setCreateOpen(false)} />
      ) : null}
      {contributeTarget === undefined ? null : (
        <GoalContributionDrawer
          goal={contributeTarget}
          defaultType="deposit"
          onClose={() => setContributeTarget(undefined)}
        />
      )}
      {abandonTarget === undefined ? null : (
        <AbandonGoalDialog
          goal={abandonTarget}
          isPending={abandon.isPending}
          onCancel={() => setAbandonTarget(undefined)}
          onConfirm={() => void confirmAbandon()}
        />
      )}
    </section>
  );
}
