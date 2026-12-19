"use client";

import {
  formatMinor,
  type Goal,
  type GoalFeasibilityReport,
  type GoalScenarioType,
  type SafetyBufferState
} from "@treasury-ops/shared";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { RubberSegment, SpotlightCard } from "@/components/bits";
import { SignedMoney } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import { SafetyBufferDrawer } from "./safety-buffer-drawer";

type GoalFeasibilityStudioProps = Readonly<{
  feasibility: GoalFeasibilityReport | null;
  safetyBuffer: SafetyBufferState | null;
  activeGoals: readonly Goal[];
  selectedScenarioType: GoalScenarioType;
  onSelectScenarioType: (type: GoalScenarioType) => void;
}>;

const statusBadgeStyles = {
  feasible: "border-income/30 bg-income/10 text-income",
  delayed: "border-warning/30 bg-warning/10 text-warning",
  at_risk: "border-expense/30 bg-expense/10 text-expense",
  overdue: "border-expense/40 bg-expense/15 text-expense font-bold",
  achieved: "border-accent/30 bg-accent/10 text-accent",
  indeterminate: "border-line bg-surface-muted/70 text-foreground-muted"
} as const;

const statusLabels = {
  feasible: "Feasible",
  delayed: "Delayed",
  at_risk: "At Risk",
  overdue: "Overdue",
  achieved: "Achieved",
  indeterminate: "Pending Data"
} as const;

function formatDate(date: Date | string | null): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function maskCurrencyTokens(text: string): string {
  return text.replace(/₹[\d,]+(?:\.\d+)?/g, "₹ ••••");
}

export function GoalFeasibilityStudio({
  feasibility,
  safetyBuffer,
  activeGoals,
  selectedScenarioType,
  onSelectScenarioType
}: GoalFeasibilityStudioProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const searchParams = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const fmt = (minor: number): string => (privacyMode ? "₹ ••••••" : formatMinor(minor));

  useEffect(() => {
    if (searchParams.get("safety-buffer") === "open") {
      setDrawerOpen(true);
    }
  }, [searchParams]);

  if (!feasibility || activeGoals.length === 0) {
    return null;
  }

  const currentScenario =
    feasibility.scenarios.find((s) => s.scenarioType === selectedScenarioType) ??
    feasibility.scenarios[0];

  const scenarioOptions = feasibility.scenarios.map((scenario) => ({
    value: scenario.scenarioType,
    label: scenario.name
  }));

  return (
    <SpotlightCard
      as="section"
      aria-labelledby="feasibility-heading"
      spotlightColor="var(--color-chart-4)"
      spotlightSize={520}
      className="p-5 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="feasibility-heading"
              className="text-lg font-bold tracking-tight text-foreground"
            >
              Goal Feasibility &amp; Cashflow Allocations
            </h2>
            <span className="rounded-full border border-line bg-surface-muted/70 px-2.5 py-0.5 font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Read-Only Advisory
            </span>
          </div>
          <p className="mt-1 text-xs text-foreground-muted">
            Simulated scenarios matching required goal contributions with conservative forecast cash
            flow
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line-strong bg-surface-muted/60 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span aria-hidden="true">🛡️</span>
            <span>Cushion:</span>
            <span className="tnum font-mono font-bold text-accent">
              {fmt(feasibility.safetyBufferTargetMinor)}
            </span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="my-5 grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Available Monthly Cash
          </p>
          <p className="tnum mt-2 font-mono text-lg font-bold text-foreground">
            {fmt(feasibility.conservativeAvailableMonthlyMinor)}/mo
          </p>
          <span className="mt-0.5 block text-2xs text-foreground-muted">Conservative forecast</span>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Required Monthly Total
          </p>
          <p className="tnum mt-2 font-mono text-lg font-bold text-foreground">
            {fmt(feasibility.totalRequiredMonthlyMinor)}/mo
          </p>
          <span className="mt-0.5 block text-2xs text-foreground-muted">
            Across active deadlines
          </span>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Monthly Surplus / Gap
          </p>
          <div className="mt-2">
            <SignedMoney minor={feasibility.monthlySurplusMinor} size="md" />
          </div>
          <span className="mt-0.5 block text-2xs text-foreground-muted">Net cash generation</span>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Safety Cushion Reserve
          </p>
          <p className="tnum mt-2 font-mono text-lg font-bold text-foreground">
            {fmt(feasibility.liquidBalanceMinor)}
          </p>
          <span
            className={`tnum mt-0.5 block text-2xs font-medium ${
              feasibility.liquidBufferGapMinor > 0 ? "text-warning" : "text-income"
            }`}
          >
            {feasibility.liquidBufferGapMinor > 0
              ? `${fmt(feasibility.liquidBufferGapMinor)} gap to buffer`
              : "Buffer fully funded"}
          </span>
        </div>
      </div>

      {/* Scenario Tabs */}
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RubberSegment
            options={scenarioOptions}
            value={selectedScenarioType}
            onChange={onSelectScenarioType}
            ariaLabel="Feasibility allocation scenario"
            size="sm"
          />
        </div>

        {currentScenario ? (
          <div className="mt-4">
            <p className="mb-3.5 text-xs text-foreground-muted">{currentScenario.description}</p>

            <div className="overflow-x-auto rounded-2xl border border-line bg-surface-muted/25">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-surface-muted/55 font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5">Goal</th>
                    <th className="px-3.5 py-2.5">Target Date</th>
                    <th className="px-3.5 py-2.5 text-right">Required/mo</th>
                    <th className="px-3.5 py-2.5 text-right">Allocated/mo</th>
                    <th className="px-3.5 py-2.5">Projected Range</th>
                    <th className="px-3.5 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {currentScenario.allocations.map((alloc) => (
                    <tr key={alloc.goalId} className="transition-colors hover:bg-surface-muted/40">
                      <td className="px-3.5 py-3">
                        <span className="font-semibold text-foreground">{alloc.goalName}</span>
                        <p className="mt-0.5 text-2xs text-foreground-muted">
                          {privacyMode
                            ? maskCurrencyTokens(alloc.explainability)
                            : alloc.explainability}
                        </p>
                      </td>
                      <td className="tnum px-3.5 py-3 text-foreground-muted">
                        {alloc.targetDate ? formatDate(alloc.targetDate) : "No deadline"}
                      </td>
                      <td className="tnum px-3.5 py-3 text-right font-mono font-medium text-foreground">
                        {alloc.requiredMonthlyMinor !== null
                          ? fmt(alloc.requiredMonthlyMinor)
                          : "—"}
                      </td>
                      <td className="tnum px-3.5 py-3 text-right font-mono font-bold text-foreground">
                        {fmt(alloc.allocatedMonthlyMinor)}
                      </td>
                      <td className="px-3.5 py-3 text-foreground-muted">
                        {alloc.projectedRange.baselineDate ? (
                          <span className="tnum font-mono text-2xs">
                            {formatDate(alloc.projectedRange.optimisticDate)} –{" "}
                            {formatDate(alloc.projectedRange.pessimisticDate)}
                          </span>
                        ) : (
                          "Indeterminate"
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-2xs font-semibold ${statusBadgeStyles[alloc.status]}`}
                        >
                          {statusLabels[alloc.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>

      <SafetyBufferDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        state={safetyBuffer}
        activeGoals={activeGoals}
      />
    </SpotlightCard>
  );
}
