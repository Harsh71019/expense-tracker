import { z } from "zod";

import { AccountSchema } from "./account.js";
import { GoalFeasibilityReportSchema } from "./goal-feasibility.js";
import { GoalIdSchema, GoalPlanSchema, GoalSchema } from "./goal.js";
import { SafetyBufferStateSchema } from "./safety-buffer.js";

const NonNegativeMinorSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const SignedMinorSchema = z
  .number()
  .int()
  .min(Number.MIN_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER);
const PositiveMinorSchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);

export const GoalOverviewTimelineItemSchema = z.object({
  goalId: GoalIdSchema,
  name: z.string(),
  progressMinor: SignedMinorSchema,
  targetMinor: PositiveMinorSchema,
  pct: z.number(),
  requiredMonthlyMinor: NonNegativeMinorSchema.nullable(),
  allocatedMonthlyMinor: NonNegativeMinorSchema,
  statusLabel: z.string()
});

export const GoalsOverviewSummarySchema = z.object({
  activeCount: z.number().int().min(0),
  achievedCount: z.number().int().min(0),
  totalTargetMinor: NonNegativeMinorSchema,
  totalSavedMinor: NonNegativeMinorSchema,
  totalRemainingMinor: NonNegativeMinorSchema,
  overallProgressPct: z.number().min(0).max(100),
  monthlyAllocationMinor: NonNegativeMinorSchema,
  freeSurplusMinor: SignedMinorSchema,
  onTrackCount: z.number().int().min(0),
  atRiskCount: z.number().int().min(0)
});

export const GoalsOverviewSchema = z.object({
  asOf: z.coerce.date(),
  active: z.array(GoalSchema),
  achieved: z.array(GoalSchema),
  plans: z.array(GoalPlanSchema),
  accounts: z.array(AccountSchema),
  feasibility: GoalFeasibilityReportSchema.nullable(),
  safetyBuffer: SafetyBufferStateSchema.nullable(),
  summary: GoalsOverviewSummarySchema,
  timeline: z.array(GoalOverviewTimelineItemSchema)
});

export type GoalOverviewTimelineItem = z.infer<typeof GoalOverviewTimelineItemSchema>;
export type GoalsOverviewSummary = z.infer<typeof GoalsOverviewSummarySchema>;
export type GoalsOverview = z.infer<typeof GoalsOverviewSchema>;
