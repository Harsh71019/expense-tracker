import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Goal, GoalsOverview } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GoalManager } from "./goal-manager";

const mocks = vi.hoisted(() => {
  const overview: { current: GoalsOverview | undefined } = { current: undefined };
  return { overview };
});

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams()
}));
vi.mock("../hooks/use-goals-overview", () => ({
  useGoalsOverview: (initialData?: GoalsOverview | null) => ({
    data: mocks.overview.current ?? initialData ?? undefined
  })
}));
vi.mock("../hooks/use-goals", () => ({
  useGoals: (_status: string, initial: Goal[]) => ({ data: initial }),
  useReorderGoals: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAbandonGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRecordGoalContribution: () => ({ mutateAsync: vi.fn(), isPending: false })
}));
vi.mock("../hooks/use-goal-plan", () => ({
  useGoalPlan: (_goalId: string, initialData: unknown) => ({ data: initialData })
}));

const sampleGoal: Goal = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "user-1",
  name: "Emergency Fund",
  targetMinor: 300_000_00,
  targetDate: new Date("2027-07-01T00:00:00.000Z"),
  fundingMode: "manual_envelope",
  priority: 0,
  status: "active",
  startedMinor: 0,
  progressMinor: 120_000_00,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-07-01T00:00:00.000Z")
};

describe("GoalManager", () => {
  beforeEach(() => {
    mocks.overview.current = undefined;
  });

  it("renders KPI strip, timeline panel, and opens instant deposit drawer", async () => {
    const user = userEvent.setup();
    const overview: GoalsOverview = {
      asOf: new Date("2026-07-15T10:00:00.000Z"),
      active: [sampleGoal],
      achieved: [],
      plans: [
        {
          goalId: sampleGoal.id,
          mode: "target_date",
          requiredMonthlyMinor: 15_000_00,
          projectedCompletionDate: null
        }
      ],
      accounts: [],
      feasibility: null,
      safetyBuffer: null,
      summary: {
        activeCount: 1,
        achievedCount: 0,
        totalTargetMinor: 300_000_00,
        totalSavedMinor: 120_000_00,
        totalRemainingMinor: 180_000_00,
        overallProgressPct: 40,
        monthlyAllocationMinor: 15_000_00,
        freeSurplusMinor: 25_000_00,
        onTrackCount: 1,
        atRiskCount: 0
      },
      timeline: [
        {
          goalId: sampleGoal.id,
          name: sampleGoal.name,
          progressMinor: sampleGoal.progressMinor,
          targetMinor: sampleGoal.targetMinor,
          pct: 40,
          requiredMonthlyMinor: 15_000_00,
          allocatedMonthlyMinor: 15_000_00,
          statusLabel: "On track"
        }
      ]
    };

    mocks.overview.current = overview;

    render(
      <GoalManager
        initialActive={overview.active}
        initialAchieved={overview.achieved}
        initialPlans={overview.plans}
        accounts={[]}
        initialOverview={overview}
      />
    );

    expect(screen.getByRole("heading", { name: /Goals & milestones/i })).toBeVisible();
    expect(screen.getByText("Saved vs remaining by goal")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "+ Deposit" }));
    expect(screen.getByLabelText(/Deposit amount/i)).toBeVisible();
  });
});
