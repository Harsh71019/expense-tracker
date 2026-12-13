"use client";

import type {
  Account,
  Goal,
  GoalFeasibilityReport,
  GoalPlan,
  GoalScenarioAllocation,
  GoalScenarioType,
  SafetyBufferState
} from "@treasury-ops/shared";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { AnimatedList, AnimatedListItem, CountUp } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatCardLabel, StatCardValue } from "@/components/ui/stat-card";
import { toast } from "@/lib/toast";

import { useGoalPlan } from "../hooks/use-goal-plan";
import { useAbandonGoal, useGoals, useReorderGoals } from "../hooks/use-goals";
import { AbandonGoalDialog } from "./abandon-goal-dialog";
import { GoalCard } from "./goal-card";
import { GoalEditorDrawer } from "./goal-editor-drawer";
import { GoalFeasibilityStudio } from "./goal-feasibility-studio";

type GoalManagerProps = Readonly<{
  initialActive: Goal[];
  initialAchieved: Goal[];
  initialPlans: GoalPlan[];
  accounts: Account[];
  feasibility?: GoalFeasibilityReport | null | undefined;
  safetyBuffer?: SafetyBufferState | null | undefined;
}>;

type ActiveGoalCardProps = Readonly<{
  goal: Goal;
  initialPlan: GoalPlan | undefined;
  accountName: string | undefined;
  allocation?: GoalScenarioAllocation | undefined;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onAbandon: (goal: Goal) => void;
}>;

function ActiveGoalCard({
  goal,
  initialPlan,
  accountName,
  allocation,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onAbandon
}: ActiveGoalCardProps): ReactNode {
  const plan = useGoalPlan(goal.id, initialPlan);
  return (
    <GoalCard
      goal={goal}
      plan={plan.data}
      accountName={accountName}
      allocation={allocation}
      canMoveUp={canMoveUp}
      canMoveDown={canMoveDown}
      onMoveUp={onMoveUp}
      onMoveDown={onMoveDown}
      onAbandon={onAbandon}
    />
  );
}

export function GoalManager({
  initialActive,
  initialAchieved,
  initialPlans,
  accounts,
  feasibility = null,
  safetyBuffer = null
}: GoalManagerProps): ReactNode {
  const activeQuery = useGoals("active", initialActive);
  const achievedQuery = useGoals("achieved", initialAchieved);
  const reorder = useReorderGoals();
  const abandon = useAbandonGoal();
  const [createOpen, setCreateOpen] = useState(false);
  const [achievedOpen, setAchievedOpen] = useState(false);
  const [abandonTarget, setAbandonTarget] = useState<Goal>();
  const [searchQuery, setSearchQuery] = useState("");
  const [order, setOrder] = useState(() => initialActive.map((goal) => goal.id));
  const [selectedScenarioType, setSelectedScenarioType] =
    useState<GoalScenarioType>("priority_order");

  const active = activeQuery.data ?? initialActive;
  const achieved = achievedQuery.data ?? initialAchieved;

  const currentScenario =
    feasibility?.scenarios.find((s) => s.scenarioType === selectedScenarioType) ??
    feasibility?.scenarios[0];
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

  const accountById = new Map(accounts.map((account) => [account.id, account.name]));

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
    <section className="space-y-6">
      <PageHeader
        eyebrow="Planning · Savings"
        title="Goals"
        description="Target savings, funded progress, and milestones."
        action={
          <Button type="button" className="w-full sm:w-auto" onClick={() => setCreateOpen(true)}>
            <span className="mr-1 text-base leading-none">+</span> New goal
          </Button>
        }
      />

      {active.length > 0 ? (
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
        feasibility={feasibility}
        safetyBuffer={safetyBuffer}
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
                initialPlan={initialPlans.find((plan) => plan.goalId === goal.id)}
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
        <GoalEditorDrawer accounts={accounts} onClose={() => setCreateOpen(false)} />
      ) : null}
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
