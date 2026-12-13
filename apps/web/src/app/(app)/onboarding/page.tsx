import type { Metadata } from "next";
import type { ReactNode } from "react";

import { BorderGlow } from "@/components/bits";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PageShell } from "@/components/ui/page-shell";
import { OnboardingWizard } from "@/features/financial-profile";
import { getFinancialDiagnostic } from "@/features/financial-profile/server/get-financial-diagnostic";

export const metadata: Metadata = {
  title: "Financial Readiness & Onboarding | TreasuryOps",
  description:
    "Server-authoritative onboarding diagnostic tracking your Financial Copilot setup and capability prerequisites."
};

export default async function OnboardingPage(): Promise<ReactNode> {
  const diagnostic = await getFinancialDiagnostic();

  return (
    <PageShell width="standard" className="animate-fade-in">
      <Breadcrumbs
        items={[{ label: "Dashboard", href: "/" }, { label: "Onboarding & Readiness" }]}
      />

      <BorderGlow glowColor="var(--color-accent)">
        <div className="flex flex-col gap-2 p-5 sm:p-6">
          <p className="font-mono text-2xs font-semibold tracking-[0.18em] text-accent uppercase">
            Financial Copilot / Setup
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Financial Readiness Diagnostic
          </h1>
          <p className="max-w-2xl text-sm text-foreground-muted">
            Track your data readiness, complete essential onboarding steps, and unlock advanced
            intelligence engines.
          </p>
        </div>
      </BorderGlow>

      <OnboardingWizard initialDiagnostic={diagnostic} />
    </PageShell>
  );
}
