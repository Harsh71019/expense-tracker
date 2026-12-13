import type { ReactNode } from "react";

import { BlurText } from "@/components/bits";
import { DataReadinessPanel } from "@/features/financial-profile";
import { getFinancialDiagnostic } from "@/features/financial-profile/server/get-financial-diagnostic";
import { EssentialBurnCard, SafetyStatusPanel } from "@/features/financial-safety";
import { getEssentialBurn } from "@/features/financial-safety/server/get-essential-burn";
import { getSafetyEvaluation } from "@/features/financial-safety/server/get-safety-evaluation";

export default async function SafetyPage(): Promise<ReactNode> {
  const [diagnostic, essentialBurn, safetyEvaluation] = await Promise.all([
    getFinancialDiagnostic(),
    getEssentialBurn(),
    getSafetyEvaluation()
  ]);

  return (
    <section className="flex flex-col gap-6 pt-2">
      <header className="flex flex-col gap-1.5">
        <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
          Financial Protection
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          <BlurText text="Financial safety & readiness" />
        </h1>
        <p className="text-sm text-foreground-muted">
          Emergency runway, essential burn baseline, and financial profile completeness.
        </p>
      </header>

      <SafetyStatusPanel initialData={safetyEvaluation} />

      <DataReadinessPanel
        initialDiagnostic={diagnostic}
        showAction={!safetyEvaluation || safetyEvaluation.nextAction === "none"}
      />

      <EssentialBurnCard initialData={essentialBurn} />
    </section>
  );
}
