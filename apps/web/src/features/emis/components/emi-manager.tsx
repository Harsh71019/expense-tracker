"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type EmiPlanPage,
  type EmiPlanStatus,
  type EmiSummary
} from "@treasury-ops/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatCardLabel, StatCardValue } from "@/components/ui/stat-card";

import { useEmiPlans, useEmiSummary } from "../hooks/use-emis";
import { CreateEmiPlanSheet } from "./create-emi-plan-sheet";
import { EmiPlanCard } from "./emi-plan-card";

type StatusTab = EmiPlanStatus | "all";

const STATUS_TABS: readonly StatusTab[] = ["active", "completed", "cancelled", "all"];

const STATUS_TAB_LABEL: Record<StatusTab, string> = {
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
  all: "All"
};

function isValidStatusTab(value: string | null): value is StatusTab {
  return value === "active" || value === "completed" || value === "cancelled" || value === "all";
}

export function EmiManager({
  initialActive,
  initialSummary
}: Readonly<{ initialActive: EmiPlanPage; initialSummary: EmiSummary }>): ReactNode {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const status: StatusTab = isValidStatusTab(statusParam) ? statusParam : "active";

  const query = status === "all" ? ({ limit: 50 } as const) : ({ status, limit: 50 } as const);

  const plansQuery = useEmiPlans(query, status === "active" ? initialActive : undefined);
  const summaryQuery = useEmiSummary(initialSummary);

  const items = plansQuery.data?.items ?? [];
  const summary = summaryQuery.data ?? initialSummary;

  const [createOpen, setCreateOpen] = useState(false);

  function setStatus(next: StatusTab): void {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "active") {
      params.delete("status");
    } else {
      params.set("status", next);
    }
    const nextQueryString = params.toString();
    router.push(nextQueryString === "" ? "/emis" : `/emis?${nextQueryString}`);
  }

  return (
    <section className="space-y-5">
      <PageHeader
        eyebrow="Credit cards / EMI tracking"
        title="EMI Plans"
        description="Track remaining principal, billed principal & interest installments, and upcoming expected installments. Remaining EMI principal stays within your card liability so net worth counts it once."
        action={
          <Button type="button" className="w-full sm:w-auto" onClick={() => setCreateOpen(true)}>
            <span className="mr-1 text-base leading-none">+</span> Add EMI plan
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatCard padding="sm">
          <StatCardLabel>Remaining principal</StatCardLabel>
          <StatCardValue>{formatMinor(summary.totalRemainingPrincipalMinor)}</StatCardValue>
          <p className="mt-1 text-2xs text-foreground-muted">Within card liability</p>
        </StatCard>
        <StatCard padding="sm">
          <StatCardLabel>Next expected</StatCardLabel>
          <StatCardValue>{formatMinor(summary.nextExpectedTotalMinor)}</StatCardValue>
          <p className="mt-1 text-2xs text-foreground-muted">
            {summary.upcomingInstallmentsCount} upcoming{" "}
            {summary.upcomingInstallmentsCount === 1 ? "installment" : "installments"}
          </p>
        </StatCard>
        <StatCard padding="sm">
          <StatCardLabel>Plans</StatCardLabel>
          <StatCardValue>{summary.totalActivePlans} active</StatCardValue>
          <p className="mt-1 text-2xs text-foreground-muted">
            {summary.totalCompletedPlans} completed · {summary.totalObservedInstallments} billed
          </p>
        </StatCard>
        <StatCard padding="sm">
          <StatCardLabel>Billed interest</StatCardLabel>
          <StatCardValue>{formatMinor(summary.totalBilledInterestMinor)}</StatCardValue>
          <p className="mt-1 text-2xs text-foreground-muted">
            Principal billed: {formatMinor(summary.totalBilledPrincipalMinor)}
          </p>
        </StatCard>
      </div>

      {summary.byAccount.length > 0 ? (
        <div className="rounded-2xl border border-border/70 bg-surface-elevated/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
              Card liability breakdown
            </h2>
            <span className="text-2xs text-foreground-muted">
              EMI remaining principal is shown inside each card&apos;s liability — never
              double-counted
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {summary.byAccount.map((card) => (
              <div
                key={card.accountId}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface/60 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {card.accountName}
                  </p>
                  <p className="text-2xs text-foreground-muted">
                    {card.activePlansCount} active · {card.completedPlansCount} completed · Card
                    balance {formatSignedCompactMinor(card.cardBalanceMinor)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-sm font-bold text-foreground">
                    {formatMinor(card.remainingPrincipalMinor)}
                  </p>
                  <p className="text-2xs text-foreground-muted">EMI left</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex items-center gap-1.5 overflow-x-auto">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={status === tab}
            onClick={() => setStatus(tab)}
            className={`inline-flex min-h-10 shrink-0 items-center rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              status === tab
                ? "border-accent bg-accent-glow text-accent shadow-xs"
                : "border-border/70 bg-surface-elevated/50 text-foreground-muted hover:border-accent/40 hover:text-foreground"
            }`}
          >
            {STATUS_TAB_LABEL[tab]}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={`No ${status === "all" ? "" : `${status} `}EMI plans`}
          description="Create an EMI plan linked to a credit card, then attach your posted purchase, conversion credit, and monthly principal/interest entries."
          action={
            <Button type="button" onClick={() => setCreateOpen(true)}>
              Add EMI plan
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((plan) => (
            <EmiPlanCard key={plan.id} plan={plan} />
          ))}
        </div>
      )}

      <CreateEmiPlanSheet open={createOpen} onClose={() => setCreateOpen(false)} />
    </section>
  );
}
