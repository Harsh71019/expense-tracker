import type { ReactNode } from "react";

import {
  getRetirementBaseline,
  RetirementPlanner,
  simulateRetirementServer
} from "@/features/retirement";

export default async function RetirementPage(): Promise<ReactNode> {
  const initialBaseline = await getRetirementBaseline();
  const initialSimulation =
    initialBaseline !== null
      ? await simulateRetirementServer(initialBaseline.suggestedSimulation)
      : null;

  return (
    <RetirementPlanner initialBaseline={initialBaseline} initialSimulation={initialSimulation} />
  );
}
