"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type Account,
  type Goal,
  type GoalContribution,
  type GoalContributionType,
  type GoalPlan,
  type ListTransactionsQuery,
  type TransactionPage
} from "@treasury-ops/shared";
import { useId, useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { BlurText, CountUp, SpotlightCard } from "@/components/bits";
import { ChartCard, ChartTooltip } from "@/components/charts";
import { Button } from "@/components/ui/button";
import { Money, SignedMoney } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import { toast } from "@/lib/toast";

import { useGoalPlan } from "../hooks/use-goal-plan";
import { useAbandonGoal, useGoal } from "../hooks/use-goals";
import { goalVerdict } from "../model/goal-verdict";
import { AbandonGoalDialog } from "./abandon-goal-dialog";
import { GoalContributionDrawer } from "./goal-contribution-drawer";
import { GoalContributions } from "./goal-contributions";
import { GoalEditorDrawer } from "./goal-editor-drawer";
import { GoalProgressRing } from "./goal-progress-ring";
import { ManualGoalContributions } from "./manual-goal-contributions";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

const shortDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  timeZone: "Asia/Kolkata"
});

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

type GoalDetailProps = Readonly<{
  initialGoal: Goal;
  initialPlan: GoalPlan | null;
  accounts: Account[];
  contributionFilters?: ListTransactionsQuery | undefined;
  initialContributions?: TransactionPage | undefined;
  initialManualContributions?: GoalContribution[] | undefined;
}>;

export function GoalDetail({
  initialGoal,
  initialPlan,
  accounts,
  contributionFilters,
  initialContributions,
  initialManualContributions
}: GoalDetailProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const gradientId = useId();
  const goalQuery = useGoal(initialGoal.id, initialGoal);
  const planQuery = useGoalPlan(initialGoal.id, initialPlan ?? undefined);
  const abandon = useAbandonGoal();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [contributionState, setContributionState] = useState<{
    open: boolean;
    type: GoalContributionType;
  }>({ open: false, type: "deposit" });

  const goal = goalQuery.data ?? initialGoal;
  const plan = planQuery.data;
  const accountName =
    goal.linkedAccountId === undefined
      ? undefined
      : accounts.find((account) => account.id === goal.linkedAccountId)?.name;
  const verdict = goalVerdict(goal, plan, new Date());
  const remainingMinor = Math.max(0, goal.targetMinor - Math.max(0, goal.progressMinor));

  const trendPoints = (() => {
    if (goal.fundingMode === "manual_envelope" && initialManualContributions !== undefined) {
      const sorted = initialManualContributions
        .slice()
        .sort((a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime());
      let running = 0;
      return sorted.map((c) => {
        running += c.type === "deposit" ? c.amountMinor : -c.amountMinor;
        const d = new Date(c.occurredAt);
        return {
          label: shortDateFormatter.format(d),
          fullDate: dateFormatter.format(d),
          cumulativeMinor: running
        };
      });
    }
    if (initialContributions !== undefined) {
      const sorted = initialContributions.items
        .slice()
        .sort((a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime());
      let running = 0;
      return sorted.map((txn) => {
        running += txn.type === "income" ? txn.amountMinor : -txn.amountMinor;
        const d = new Date(txn.occurredAt);
        return {
          label: shortDateFormatter.format(d),
          fullDate: dateFormatter.format(d),
          cumulativeMinor: running
        };
      });
    }
    return [];
  })();

  async function confirmAbandon(): Promise<void> {
    try {
      await abandon.mutateAsync(goal.id);
      setConfirmOpen(false);
      toast.success("Goal abandoned");
    } catch {
      toast.error("Could not abandon this goal");
    }
  }

  return (
    <section className="space-y-6">
      <SpotlightCard
        spotlightColor={goal.status === "achieved" ? "var(--color-income)" : "var(--color-accent)"}
        spotlightSize={480}
        className="p-4 sm:p-8"
      >
        <div className="flex flex-wrap items-start gap-5">
          <GoalProgressRing
            progressMinor={goal.progressMinor}
            targetMinor={goal.targetMinor}
            size={116}
          />
          <div className="min-w-[200px] flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-2xs font-bold tracking-[0.16em] text-accent uppercase">
                {goal.status}
              </span>
              <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                {goal.fundingMode === "manual_envelope"
                  ? "Manual Envelope"
                  : goal.fundingMode === "linked_account"
                    ? "Linked Account"
                    : "Tagged"}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              <BlurText text={goal.name} />
            </h1>
            <p className="mt-1.5 text-sm text-foreground-muted">
              {goal.fundingMode === "manual_envelope"
                ? "Progress from independent contributions & cash allocations"
                : goal.fundingMode === "linked_account"
                  ? `Progress from ${accountName ?? "linked account"}`
                  : `Progress from #${goal.tag ?? "tagged"} entries`}
            </p>
            <div className="mt-5 flex flex-wrap items-baseline gap-2">
              <SignedMoney minor={goal.progressMinor} size="hero" />
              <span className="text-sm text-foreground-muted">of</span>
              <Money minor={goal.targetMinor} size="lg" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {goal.fundingMode === "manual_envelope" && goal.status === "active" ? (
              <>
                <Button
                  type="button"
                  onClick={() => setContributionState({ open: true, type: "deposit" })}
                >
                  + Deposit
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setContributionState({ open: true, type: "withdrawal" })}
                >
                  − Withdraw
                </Button>
              </>
            ) : null}
            <Button type="button" variant="secondary" onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            {goal.status === "active" ? (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="min-h-11 rounded-full border border-expense/30 bg-expense/10 px-4 py-2 text-sm font-semibold text-expense transition-colors hover:bg-expense/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-expense"
              >
                Abandon
              </button>
            ) : null}
          </div>
        </div>
      </SpotlightCard>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SpotlightCard spotlightColor="var(--color-income)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Saved So Far
          </p>
          <p className="tnum mt-2 font-mono text-xl font-bold text-income">
            {privacyMode ? (
              "₹ ••••••"
            ) : (
              <CountUp
                value={Math.max(0, goal.progressMinor) / 100}
                format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
              />
            )}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            of {privacyMode ? "••••" : formatMinor(goal.targetMinor)} target
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Remaining Gap
          </p>
          <p className="tnum mt-2 font-mono text-xl font-bold text-foreground">
            {privacyMode ? (
              "₹ ••••••"
            ) : (
              <CountUp
                value={remainingMinor / 100}
                format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
              />
            )}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">{verdict.label}</p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-accent)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Monthly pace
          </p>
          <p className="tnum mt-2 font-mono text-xl font-bold text-foreground">
            {plan?.requiredMonthlyMinor === null || plan?.requiredMonthlyMinor === undefined
              ? "Not enough history"
              : privacyMode
                ? "₹ ••••••"
                : formatMinor(plan.requiredMonthlyMinor)}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            {plan?.mode === "target_date" ? "Required per month" : "Observed rate"}
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Target &amp; Projection
          </p>
          <p className="tnum mt-2 font-mono text-base font-bold text-foreground">
            {goal.targetDate === undefined ? "No deadline" : dateFormatter.format(goal.targetDate)}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            {plan?.projectedCompletionDate
              ? `Est. ${dateFormatter.format(plan.projectedCompletionDate)}`
              : "Add entries to project date"}
          </p>
        </SpotlightCard>
      </div>

      {trendPoints.length > 1 ? (
        <ChartCard
          eyebrow="Progress curve"
          title="Contribution accumulation trend"
          subtitle={`Cumulative build-up across ${trendPoints.length} entries`}
          spotlightColor="var(--color-income)"
        >
          <div
            role="img"
            aria-label={`Cumulative contribution chart for ${goal.name}`}
            className="h-[220px] w-full min-w-0"
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 640, height: 220 }}
            >
              <AreaChart data={trendPoints} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-income)" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="var(--color-income)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  tick={{
                    fill: "var(--color-foreground-muted)",
                    fontSize: 11,
                    fontFamily: "var(--font-mono)"
                  }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) => formatYAxisTick(v, privacyMode)}
                  tick={{
                    fill: "var(--color-foreground-muted)",
                    fontSize: 11,
                    fontFamily: "var(--font-mono)"
                  }}
                />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="cumulativeMinor"
                  name="Saved"
                  stroke="var(--color-income)"
                  strokeWidth={2.5}
                  fill={`url(#${gradientId})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      ) : null}

      {goal.fundingMode === "manual_envelope" ? (
        <ManualGoalContributions
          goalId={goal.id}
          initialContributions={initialManualContributions ?? []}
          onAddDeposit={() => setContributionState({ open: true, type: "deposit" })}
          onAddWithdrawal={() => setContributionState({ open: true, type: "withdrawal" })}
        />
      ) : contributionFilters !== undefined && initialContributions !== undefined ? (
        <GoalContributions filters={contributionFilters} initialPage={initialContributions} />
      ) : null}

      {editOpen ? (
        <GoalEditorDrawer goal={goal} accounts={accounts} onClose={() => setEditOpen(false)} />
      ) : null}
      {contributionState.open ? (
        <GoalContributionDrawer
          goal={goal}
          defaultType={contributionState.type}
          onClose={() => setContributionState({ open: false, type: "deposit" })}
        />
      ) : null}
      {confirmOpen ? (
        <AbandonGoalDialog
          goal={goal}
          isPending={abandon.isPending}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void confirmAbandon()}
        />
      ) : null}
    </section>
  );
}
