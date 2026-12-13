"use client";

import { formatMinor, type EmiPlan, type EmiPlanStatus } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";

const STATUS_BADGE: Record<
  EmiPlanStatus,
  Readonly<{ label: string; variant: "accent" | "success" | "reversed" }>
> = {
  active: { label: "Active", variant: "accent" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "reversed" }
};

function formatDateShort(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

export function EmiPlanCard({ plan }: Readonly<{ plan: EmiPlan }>): ReactNode {
  const badge = STATUS_BADGE[plan.status];
  const progressPct =
    plan.totalInstallments > 0
      ? Math.min(100, Math.round((plan.observedInstallmentsCount / plan.totalInstallments) * 100))
      : 0;

  return (
    <Link
      href={`/emis/${plan.id}`}
      className="group flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-surface-elevated/80 p-5 transition-all duration-150 hover:border-accent/50 hover:shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-foreground group-hover:text-accent">
              {plan.name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-foreground-muted">
              {plan.accountName ?? "Credit card"}
              {plan.merchantName !== null ? ` · ${plan.merchantName}` : ""}
            </p>
          </div>
          <Badge variant={badge.variant} pulse={plan.status === "active"}>
            {badge.label}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/60 bg-surface-muted/40 p-3">
          <div>
            <p className="text-2xs font-semibold uppercase tracking-wider text-foreground-muted">
              Remaining
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-foreground">
              {formatMinor(plan.remainingPrincipalMinor)}
            </p>
          </div>
          <div>
            <p className="text-2xs font-semibold uppercase tracking-wider text-foreground-muted">
              Original
            </p>
            <p className="mt-0.5 font-mono text-sm font-medium text-foreground-muted">
              {formatMinor(plan.originalPrincipalMinor)}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-foreground-muted">
            <span>
              {plan.observedInstallmentsCount} of {plan.totalInstallments} installments observed
            </span>
            <span className="font-mono font-semibold">{progressPct}%</span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${plan.name} installment progress`}
          >
            <div
              className={`h-full rounded-full transition-all ${
                plan.status === "completed" ? "bg-income" : "bg-accent"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {plan.nextExpectedInstallment !== null ? (
        <div className="rounded-xl border border-dashed border-accent/40 bg-accent-glow/40 px-3 py-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-accent">
              Next expected #{plan.nextExpectedInstallment.installmentNumber}
            </span>
            <span className="font-mono font-semibold text-foreground">
              {formatMinor(plan.nextExpectedInstallment.expectedTotalMinor)}
            </span>
          </div>
          <p className="mt-0.5 text-foreground-muted">
            {plan.nextExpectedInstallment.expectedDate !== null
              ? `Est. ${formatDateShort(plan.nextExpectedInstallment.expectedDate)}`
              : "Upcoming (unposted)"}
            {" · "}
            Principal {formatMinor(plan.nextExpectedInstallment.expectedPrincipalMinor)}
            {plan.nextExpectedInstallment.expectedInterestMinor !== null
              ? ` + Interest ${formatMinor(plan.nextExpectedInstallment.expectedInterestMinor)}`
              : ""}
          </p>
        </div>
      ) : (
        <div className="flex items-center justify-between border-t border-border/50 pt-2.5 text-xs text-foreground-muted">
          <span>Billed interest: {formatMinor(plan.billedInterestMinor)}</span>
          <span className="font-medium text-foreground">View history →</span>
        </div>
      )}
    </Link>
  );
}
