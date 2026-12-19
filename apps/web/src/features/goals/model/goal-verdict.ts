import type { Goal, GoalPlan, GoalScenarioAllocation } from "@treasury-ops/shared";

export type GoalVerdict = Readonly<{
  label: string;
  tone: "success" | "neutral" | "warning" | "danger" | "muted";
}>;

const targetDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

export function goalVerdict(
  goal: Goal,
  plan: GoalPlan | undefined,
  now: Date,
  allocation?: GoalScenarioAllocation | undefined
): GoalVerdict {
  if (goal.status === "achieved") return { label: "Achieved 🎉", tone: "success" };
  if (goal.status === "abandoned") return { label: "Abandoned", tone: "muted" };

  if (goal.targetDate !== undefined) {
    const formattedDate = targetDateFormatter.format(goal.targetDate);
    if (goal.targetDate.getTime() < now.getTime() || allocation?.status === "overdue") {
      return {
        label: `Overdue since ${formattedDate}`,
        tone: "danger"
      };
    }
    if (allocation?.status === "at_risk") {
      return {
        label: `At risk for ${formattedDate}`,
        tone: "danger"
      };
    }
    if (allocation?.status === "delayed") {
      return {
        label: `Behind for ${formattedDate}`,
        tone: "warning"
      };
    }
    if (allocation?.status === "feasible") {
      return {
        label: `On track for ${formattedDate}`,
        tone: "neutral"
      };
    }
    return {
      label: `Target ${formattedDate}`,
      tone: "neutral"
    };
  }

  const projected = plan?.projectedCompletionDate;
  if (projected === null || projected === undefined) {
    return { label: "Build a contribution rate", tone: "muted" };
  }

  const months = Math.max(0, monthDistance(now, projected));
  if (months === 0) return { label: "Target reached", tone: "success" };
  return {
    label: `${months} ${months === 1 ? "month" : "months"} at current rate`,
    tone: "neutral"
  };
}

function monthDistance(from: Date, to: Date): number {
  const fromParts = calendarParts(from);
  const toParts = calendarParts(to);
  return (toParts.year - fromParts.year) * 12 + toParts.month - fromParts.month;
}

function calendarParts(date: Date): Readonly<{ year: number; month: number }> {
  const value = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit"
  }).format(date);
  const [year, month] = value.split("-").map(Number);
  if (year === undefined || month === undefined) {
    throw new Error("Could not format the India calendar month.");
  }
  return { year, month };
}
