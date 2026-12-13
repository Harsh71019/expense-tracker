"use client";

import type { FinancialDiagnostic, FinancialDiagnosticKey } from "@treasury-ops/shared";
import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { AnimatedList, AnimatedListItem, BorderGlow, SpotlightCard } from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { useFinancialDiagnostic } from "../hooks/use-financial-diagnostic";
import { getDiagnosticActionConfig } from "../model/diagnostic-actions";
import { AvailableCapabilitiesCard } from "./available-capabilities";
import { ReadinessItemCard } from "./readiness-item";

const STEP_SHORT_LABELS: Record<FinancialDiagnosticKey, string> = {
  salary: "Salary",
  work_schedule: "Schedule",
  accounts: "Accounts",
  essential_categories: "Categories",
  burn_history: "Burn",
  protection: "Protection",
  debt_inventory: "Debt",
  safety_buffer: "Buffer",
  assets: "Assets",
  asset_valuations: "Valuations",
  goals: "Goals",
  reserve_sources: "Reserves"
};

export function OnboardingWizard({
  initialDiagnostic
}: Readonly<{
  initialDiagnostic: FinancialDiagnostic | null;
}>): ReactNode {
  const { data: diagnostic } = useFinancialDiagnostic(initialDiagnostic);

  if (!diagnostic) {
    return (
      <SpotlightCard hoverable={false} className="p-8 text-center text-foreground-muted">
        Unable to load financial readiness diagnostic. Please try again.
      </SpotlightCard>
    );
  }

  const nextActionConfig = getDiagnosticActionConfig(diagnostic.nextAction);
  const progressPercent =
    diagnostic.totalRequiredCount > 0
      ? Math.min(100, Math.round((diagnostic.readyCount / diagnostic.totalRequiredCount) * 100))
      : 0;

  const getOverallStatusBadge = () => {
    switch (diagnostic.overallStatus) {
      case "ready":
        return <Badge variant="success">All Core Steps Ready</Badge>;
      case "limited":
        return <Badge variant="accent">Partial Setup</Badge>;
      case "setup_required":
        return <Badge variant="problem">Setup Required</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Readiness Score Hero & Glass Stepper */}
      <BorderGlow
        glowColor={
          diagnostic.overallStatus === "ready" ? "var(--color-income)" : "var(--color-accent)"
        }
      >
        <div className="p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-accent/25 bg-accent/10 text-accent">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-foreground">Financial Copilot Readiness</h2>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {getOverallStatusBadge()}
                  <span className="tnum text-xs text-foreground-muted">
                    {diagnostic.readyCount} of {diagnostic.totalRequiredCount} core prerequisites
                    completed
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-line bg-surface-muted/50 px-4 py-2 text-right">
                <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                  Readiness score
                </p>
                <p className="tnum font-mono text-xl font-bold text-foreground">
                  {progressPercent}%
                </p>
              </div>
              {nextActionConfig ? (
                <Link
                  href={nextActionConfig.href}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground shadow-sm transition-all hover:bg-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>{nextActionConfig.label}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href="/"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-income/30 bg-income/10 px-4 py-2 text-xs font-semibold text-income transition-colors hover:bg-income/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-income"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>View Dashboard</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* Glass Diagnostic Stepper */}
          <div className="mt-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-medium text-foreground-muted">
              <span>Readiness Progress</span>
              <span className="tnum font-mono">
                {diagnostic.readyCount}/{diagnostic.totalRequiredCount} verified
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-line bg-surface-muted/70">
              <div
                className={`h-full rounded-full transition-all duration-300 ease-out ${
                  diagnostic.overallStatus === "ready" ? "bg-income" : "bg-accent"
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {diagnostic.items.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1.5">
                {diagnostic.items.map((item, idx) => {
                  const isReady = item.status === "ready";
                  const isEstimated = item.status === "estimated" || item.status === "limited";
                  return (
                    <span
                      key={item.key}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-2xs ${
                        isReady
                          ? "border-income/30 bg-income/10 text-income"
                          : isEstimated
                            ? "border-accent/30 bg-accent/10 text-accent"
                            : "border-line bg-surface-muted/50 text-foreground-muted"
                      }`}
                    >
                      <span className="font-bold">{idx + 1}.</span>
                      <span>{STEP_SHORT_LABELS[item.key]}</span>
                    </span>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Next recommended step or completion callout */}
          {nextActionConfig ? (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-accent/25 bg-accent/5 p-4">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              <div className="flex-1">
                <h4 className="text-sm font-semibold text-foreground">
                  Next Recommended Step: {nextActionConfig.label}
                </h4>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  {nextActionConfig.description}
                </p>
              </div>
              <Link
                href={nextActionConfig.href}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                <span>Proceed</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-income/30 bg-income/5 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-income" />
              <div className="flex-1">
                <h4 className="text-sm font-semibold text-foreground">
                  All Core Prerequisites Completed
                </h4>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  Your Financial Runway Clock and Safety Ladder are active on your dashboard.
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-income hover:underline"
              >
                <span>View Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </BorderGlow>

      {/* Capabilities breakdown */}
      <AvailableCapabilitiesCard
        availableCapabilities={diagnostic.availableCapabilities}
        unavailableCapabilities={diagnostic.unavailableCapabilities}
      />

      {/* Readiness checklist */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">
            Prerequisite Diagnostic Checklist
          </h3>
          <span className="font-mono text-2xs text-foreground-muted">
            {diagnostic.items.length} checks
          </span>
        </div>
        <AnimatedList className="grid grid-cols-1 gap-3">
          {diagnostic.items.map((item, idx) => (
            <AnimatedListItem key={item.key} index={idx}>
              <ReadinessItemCard item={item} />
            </AnimatedListItem>
          ))}
        </AnimatedList>
      </div>
    </div>
  );
}
