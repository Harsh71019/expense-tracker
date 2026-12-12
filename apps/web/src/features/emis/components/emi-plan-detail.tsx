"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type EmiPlanDetail as EmiPlanDetailData,
  type EmiPlanStatus,
  type Transaction
} from "@treasury-ops/shared";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "@/lib/toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatCardLabel, StatCardValue } from "@/components/ui/stat-card";

import { useDeleteEmiInstallment } from "../hooks/use-emi-mutations";
import { useEmiPlanDetail } from "../hooks/use-emis";
import { EditEmiPlanSheet } from "./edit-emi-plan-sheet";
import { RecordEmiInstallmentSheet } from "./record-emi-installment-sheet";

const STATUS_BADGE: Record<
  EmiPlanStatus,
  Readonly<{ label: string; variant: "accent" | "success" | "reversed" }>
> = {
  active: { label: "Active", variant: "accent" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "reversed" }
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

function LinkedTxnBox({
  label,
  txn,
  emptyText
}: Readonly<{ label: string; txn: Transaction | null; emptyText: string }>): ReactNode {
  return (
    <div className="rounded-xl border border-border/70 bg-surface-muted/40 p-3.5">
      <p className="text-2xs font-semibold uppercase tracking-wider text-foreground-muted">
        {label}
      </p>
      {txn !== null ? (
        <div className="mt-1.5 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{txn.description}</p>
            <p className="text-xs text-foreground-muted">{formatDate(txn.occurredAt)}</p>
          </div>
          <span className="shrink-0 font-mono text-sm font-semibold text-foreground">
            {formatMinor(txn.amountMinor)}
          </span>
        </div>
      ) : (
        <p className="mt-1.5 text-xs text-foreground-muted">{emptyText}</p>
      )}
    </div>
  );
}

export function EmiPlanDetail({
  initialDetail
}: Readonly<{ initialDetail: EmiPlanDetailData }>): ReactNode {
  const detailQuery = useEmiPlanDetail(initialDetail.plan.id, initialDetail);
  const detail = detailQuery.data ?? initialDetail;
  const { plan, account, purchaseTransaction, conversionCreditTransaction, installments } = detail;
  const nextExpected = detail.nextExpectedInstallment;
  const badge = STATUS_BADGE[plan.status];

  const [editOpen, setEditOpen] = useState(false);
  const [installmentOpen, setInstallmentOpen] = useState(false);
  const deleteInstallment = useDeleteEmiInstallment();

  const defaultNextNumber =
    nextExpected?.installmentNumber ??
    Math.min(plan.totalInstallments, plan.observedInstallmentsCount + 1);

  async function handleUnlinkInstallment(installmentId: string, num: number): Promise<void> {
    try {
      await deleteInstallment.mutateAsync({ emiId: plan.id, installmentId });
      toast.success(`Installment #${num} unlinked (ledger entries preserved)`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Could not unlink installment.");
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <Link
          href="/emis"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground-muted hover:text-accent"
        >
          ← Back to EMI plans
        </Link>
      </div>

      <PageHeader
        eyebrow={`${account.name} · Card balance ${formatSignedCompactMinor(account.balanceMinor)}`}
        title={plan.name}
        description={
          plan.merchantName !== null
            ? `${plan.merchantName} · ${plan.observedInstallmentsCount} of ${plan.totalInstallments} installments observed`
            : `${plan.observedInstallmentsCount} of ${plan.totalInstallments} installments observed`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={badge.variant} pulse={plan.status === "active"}>
              {badge.label}
            </Badge>
            <Button type="button" variant="secondary" onClick={() => setEditOpen(true)}>
              Edit plan
            </Button>
            {plan.observedInstallmentsCount < plan.totalInstallments ? (
              <Button type="button" onClick={() => setInstallmentOpen(true)}>
                + Link installment
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatCard padding="sm">
          <StatCardLabel>Remaining principal</StatCardLabel>
          <StatCardValue>{formatMinor(plan.remainingPrincipalMinor)}</StatCardValue>
          <p className="mt-1 text-2xs text-foreground-muted">Counted within card liability</p>
        </StatCard>
        <StatCard padding="sm">
          <StatCardLabel>Original principal</StatCardLabel>
          <StatCardValue>{formatMinor(plan.originalPrincipalMinor)}</StatCardValue>
          <p className="mt-1 text-2xs text-foreground-muted">
            {plan.totalInstallments} total installments
          </p>
        </StatCard>
        <StatCard padding="sm">
          <StatCardLabel>Billed principal</StatCardLabel>
          <StatCardValue>{formatMinor(plan.billedPrincipalMinor)}</StatCardValue>
          <p className="mt-1 text-2xs text-foreground-muted">
            {plan.observedInstallmentsCount} observed
          </p>
        </StatCard>
        <StatCard padding="sm">
          <StatCardLabel>Billed interest</StatCardLabel>
          <StatCardValue>{formatMinor(plan.billedInterestMinor)}</StatCardValue>
          <p className="mt-1 text-2xs text-foreground-muted">
            {plan.interestRateBps !== null
              ? `${(plan.interestRateBps / 100).toFixed(2)}% p.a.`
              : "Rate not set"}
          </p>
        </StatCard>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <LinkedTxnBox
          label="Original purchase entry"
          txn={purchaseTransaction}
          emptyText="Not linked yet — use Edit plan to attach the posted purchase transaction."
        />
        <LinkedTxnBox
          label="Conversion credit entry"
          txn={conversionCreditTransaction}
          emptyText="Not linked yet — attach the card conversion credit if your bank reversed the original charge."
        />
      </div>

      {nextExpected !== null ? (
        <div className="rounded-2xl border border-dashed border-accent/50 bg-accent-glow/30 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-2xs font-bold uppercase tracking-widest text-accent">
                Upcoming · Not yet posted
              </p>
              <h2 className="mt-1 text-base font-semibold text-foreground">
                Next expected installment (#{nextExpected.installmentNumber} of{" "}
                {plan.totalInstallments})
              </h2>
              <p className="mt-1 text-xs text-foreground-muted">
                Shown separately from posted activity so unbilled installments are never confused
                with ledger entries.
              </p>
            </div>
            <Button type="button" size="sm" onClick={() => setInstallmentOpen(true)}>
              Link posted #{nextExpected.installmentNumber}
            </Button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-2xs uppercase tracking-wider text-foreground-muted">
                Expected date
              </p>
              <p className="mt-0.5 text-sm font-semibold text-foreground">
                {nextExpected.expectedDate !== null ? formatDate(nextExpected.expectedDate) : "TBD"}
              </p>
            </div>
            <div>
              <p className="text-2xs uppercase tracking-wider text-foreground-muted">
                Expected principal
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                {formatMinor(nextExpected.expectedPrincipalMinor)}
              </p>
            </div>
            <div>
              <p className="text-2xs uppercase tracking-wider text-foreground-muted">
                Expected interest
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                {nextExpected.expectedInterestMinor !== null
                  ? formatMinor(nextExpected.expectedInterestMinor)
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-2xs uppercase tracking-wider text-foreground-muted">
                Expected total
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-accent">
                {formatMinor(nextExpected.expectedTotalMinor)}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="emi-installments-heading" className="text-base font-semibold text-foreground">
              Posted installment history
            </h2>
            <p className="text-xs text-foreground-muted">
              Billed installments linked to their principal and interest ledger entries.
            </p>
          </div>
        </div>

        {installments.length === 0 ? (
          <div className="rounded-2xl border border-border/70 bg-surface-elevated/50 p-6 text-center">
            <p className="text-sm font-medium text-foreground">No billed installments linked yet</p>
            <p className="mt-1 text-xs text-foreground-muted">
              Import your credit card statement transactions first, then link each billed principal
              and interest row here.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="emi-installments-heading"
            className="overflow-x-auto rounded-2xl border border-border/80 bg-surface-elevated/70"
          >
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-surface-muted/90 text-2xs uppercase tracking-wider text-foreground-muted backdrop-blur-xs">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    #
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Billed date
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Principal entry
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Interest entry
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Total
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {installments.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/40">
                    <th scope="row" className="px-4 py-3 font-mono font-semibold text-foreground">
                      #{item.installmentNumber}
                    </th>
                    <td className="px-4 py-3 text-xs text-foreground-muted">
                      {formatDate(item.billedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-foreground">
                        {formatMinor(item.principalMinor)}
                      </p>
                      <p className="max-w-[220px] truncate text-2xs text-foreground-muted">
                        {item.principalTransaction !== null &&
                        item.principalTransaction !== undefined
                          ? item.principalTransaction.description
                          : item.principalTransactionId !== null
                            ? "Linked transaction"
                            : "Unlinked"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono font-medium text-foreground">
                        {formatMinor(item.interestMinor)}
                      </p>
                      <p className="max-w-[220px] truncate text-2xs text-foreground-muted">
                        {item.interestTransaction !== null && item.interestTransaction !== undefined
                          ? item.interestTransaction.description
                          : item.interestMinor === 0
                            ? "No interest"
                            : "Unlinked"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-foreground">
                      {formatMinor(item.totalMinor)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deleteInstallment.isPending}
                        onClick={() =>
                          void handleUnlinkInstallment(item.id, item.installmentNumber)
                        }
                      >
                        Unlink
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {plan.notes !== null ? (
        <div className="rounded-xl border border-border/60 bg-surface-muted/30 p-3.5 text-xs text-foreground-muted">
          <span className="font-semibold text-foreground">Notes:</span> {plan.notes}
        </div>
      ) : null}

      <EditEmiPlanSheet plan={plan} open={editOpen} onClose={() => setEditOpen(false)} />
      <RecordEmiInstallmentSheet
        plan={plan}
        defaultInstallmentNumber={defaultNextNumber}
        open={installmentOpen}
        onClose={() => setInstallmentOpen(false)}
      />
    </section>
  );
}
