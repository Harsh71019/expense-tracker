"use client";

import { formatMinor, type EmiPlan, type EmiPlanStatus } from "@treasury-ops/shared";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { usePrivacy } from "@/lib/privacy/privacy-context";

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
  const { privacyMode } = usePrivacy();
  const badge = STATUS_BADGE[plan.status];
  const progressPct =
    plan.totalInstallments > 0
      ? Math.min(100, Math.round((plan.observedInstallmentsCount / plan.totalInstallments) * 100))
      : 0;

  const fmt = (minor: number): string => (privacyMode ? "₹ ••••" : formatMinor(minor));

  return (
    <Link href={`/emis/${plan.id}`} className="group block h-full focus:outline-none">
      <SpotlightCard
        spotlightColor={
          plan.status === "completed" ? "var(--color-income)" : "var(--color-chart-1)"
        }
        spotlightSize={280}
        className="flex h-full flex-col justify-between gap-4 p-5 transition-colors group-hover:border-accent/50 group-focus-visible:ring-2 group-focus-visible:ring-accent"
      >
        <div className="space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-base font-bold text-foreground transition-colors group-hover:text-accent">
                  {plan.name}
                </h3>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 text-foreground-muted opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-0.5 truncate text-xs text-foreground-muted">
                {plan.accountName ?? "Credit card"}
                {plan.merchantName !== null ? ` · ${plan.merchantName}` : ""}
              </p>
            </div>
            <Badge variant={badge.variant} pulse={plan.status === "active"}>
              {badge.label}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface-muted/40 p-3">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                Remaining
              </p>
              <p className="tnum mt-0.5 font-mono text-base font-bold text-foreground">
                {fmt(plan.remainingPrincipalMinor)}
              </p>
            </div>
            <div>
              <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                Original
              </p>
              <p className="tnum mt-0.5 font-mono text-sm font-semibold text-foreground-muted">
                {fmt(plan.originalPrincipalMinor)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-foreground-muted">
              <span>
                {plan.observedInstallmentsCount} of {plan.totalInstallments} installments
              </span>
              <span className="tnum font-mono font-semibold text-foreground">{progressPct}%</span>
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
                className={`h-full rounded-full transition-all duration-300 ${
                  plan.status === "completed" ? "bg-income" : "bg-accent"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {plan.nextExpectedInstallment !== null ? (
          <div className="rounded-2xl border border-dashed border-accent/40 bg-accent-glow/35 px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-accent">
                Next #{plan.nextExpectedInstallment.installmentNumber}
              </span>
              <span className="tnum font-mono font-bold text-foreground">
                {fmt(plan.nextExpectedInstallment.expectedTotalMinor)}
              </span>
            </div>
            <p className="mt-0.5 text-2xs text-foreground-muted">
              {plan.nextExpectedInstallment.expectedDate !== null
                ? `Est. ${formatDateShort(plan.nextExpectedInstallment.expectedDate)}`
                : "Upcoming (unposted)"}
              {" · "}P {fmt(plan.nextExpectedInstallment.expectedPrincipalMinor)}
              {plan.nextExpectedInstallment.expectedInterestMinor !== null
                ? ` + I ${fmt(plan.nextExpectedInstallment.expectedInterestMinor)}`
                : ""}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between border-t border-line pt-2.5 text-xs text-foreground-muted">
            <span className="tnum">Interest: {fmt(plan.billedInterestMinor)}</span>
            <span className="font-semibold text-foreground">View history →</span>
          </div>
        )}
      </SpotlightCard>
    </Link>
  );
}
