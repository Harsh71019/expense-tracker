import {
  RetirementSimulateResponseSchema,
  type RetirementSimulateRequest,
  type RetirementSimulateResponse
} from "@treasury-ops/shared";

import { getServerApiClient } from "@/lib/api/server";
import { debug } from "@/lib/debug";

export async function simulateRetirementServer(
  input: RetirementSimulateRequest
): Promise<RetirementSimulateResponse | null> {
  try {
    const client = await getServerApiClient();
    const { customMilestones, ...rest } = input;
    const body = customMilestones === undefined ? rest : { ...rest, customMilestones };
    const result = await client.POST("/v1/retirement/simulate", { body });
    const parsed = RetirementSimulateResponseSchema.safeParse(result.data);
    if (!parsed.success) {
      debug.api("retirement simulate response failed validation", parsed.error.flatten());
      return null;
    }
    return parsed.data;
  } catch (error: unknown) {
    debug.api("retirement simulate request failed", error);
    return null;
  }
}
