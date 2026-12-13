"use client";

import {
  formatSignedCompactMinor,
  type Account,
  type BillDetail as BillDetailModel
} from "@treasury-ops/shared";
import { ArrowLeft, CheckCircle2, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { BlurText, BorderGlow } from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { useBillDetail } from "../hooks/use-bill-detail";
import { dueLabel, formatBillDate } from "../model/bill-presentation";
import { reconciliationGate } from "../model/reconciliation";
import { BillLifecycle } from "./bill-lifecycle";
import { BillSummary } from "./bill-summary";
import { PayBillSheet } from "./pay-bill-sheet";
import { ReconcileConfirmDialog } from "./reconcile-confirm-dialog";
import { ReconciliationTable } from "./reconciliation-table";
import { StatementUploadStep } from "./statement-upload-step";

export function BillDetail({
  initialDetail,
  accounts
}: Readonly<{ initialDetail: BillDetailModel; accounts: Account[] }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const query = useBillDetail(initialDetail.bill.id, initialDetail);
  const detail = query.data ?? initialDetail;
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const gate = reconciliationGate(detail);
  const statement = detail.activeStatement;

  return (
    <section className="flex flex-col gap-6 pt-2 animate-fade-in">
      {/* Compact Top Control Bar */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/bills"
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Bills
            </Link>
            <Link
              href={`/accounts/${detail.account.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/40 px-3 py-1 font-mono text-2xs text-foreground-muted transition-colors hover:border-accent/40 hover:text-foreground"
            >
              {detail.account.name} ·{" "}
              {privacyMode ? "₹ ••••" : formatSignedCompactMinor(detail.account.balanceMinor)}
            </Link>
            <Badge
              variant={detail.bill.reconciliationStatus === "reconciled" ? "success" : "pending"}
            >
              {detail.bill.reconciliationStatus === "reconciled"
                ? "Reconciled"
                : "Awaiting statement"}
            </Badge>
            <Badge
              variant={
                detail.bill.paymentStatus === "paid"
                  ? "success"
                  : detail.bill.paymentStatus === "partial"
                    ? "accent"
                    : "info"
              }
            >
              {detail.bill.paymentStatus === "paid"
                ? "Paid"
                : detail.bill.paymentStatus === "partial"
                  ? "Part-paid"
                  : "Unpaid"}
            </Badge>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            <BlurText text="Statement bill" />
          </h1>
          <p className="text-xs text-foreground-muted">
            Cycle {formatBillDate(detail.bill.cycleStart)} – {formatBillDate(detail.bill.cycleEnd)}{" "}
            · {dueLabel(detail.bill)} ({formatBillDate(detail.bill.dueDate)})
          </p>
        </div>
      </header>

      {/* 4 Accountability KPI Cards */}
      <BillSummary detail={detail} />

      {/* Lifecycle Stepper Hero */}
      <BillLifecycle detail={detail} />

      {query.isError ? (
        <div role="alert" className="rounded-xl border border-expense/30 bg-expense/10 p-4">
          <p className="font-semibold text-expense">Could not refresh this bill</p>
          <p className="mt-1 text-sm text-foreground-muted">{query.error.message}</p>
        </div>
      ) : null}

      {detail.bill.reconciliationStatus === "awaiting_statement" &&
      (statement === undefined || statement.status === "failed") ? (
        <>
          {statement?.status === "failed" ? (
            <p
              role="alert"
              className="rounded-2xl border border-expense/30 bg-expense/10 p-4 text-sm text-expense"
            >
              The statement could not be parsed. Check the CSV and mapping, then upload it again.
            </p>
          ) : null}
          <StatementUploadStep billId={detail.bill.id} />
        </>
      ) : null}

      {statement?.status === "pending" ? (
        <section
          aria-live="polite"
          className="glass-card rounded-3xl border-accent/30 bg-accent-glow p-6"
        >
          <h2 className="text-lg font-bold text-foreground">Verifying statement…</h2>
          <p className="mt-2 text-sm text-foreground-muted">
            The worker is parsing and matching rows. This page refreshes automatically and is safe
            to close.
          </p>
        </section>
      ) : null}

      {statement?.status === "staged" ? <ReconciliationTable detail={detail} /> : null}

      {detail.bill.reconciliationStatus === "awaiting_statement" &&
      statement?.status === "staged" ? (
        <BorderGlow glowColor={gate.canReconcile ? "var(--color-income)" : "var(--color-warning)"}>
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  gate.canReconcile ? "text-income" : "text-warning"
                }`}
                aria-hidden="true"
              />
              <div>
                <h2 className="font-bold text-foreground">Reconciliation gate</h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  {gate.unresolved === 0
                    ? "Every issuer row is matched or acknowledged."
                    : `${gate.unresolved} statement row${gate.unresolved === 1 ? "" : "s"} still need attention.`}
                </p>
              </div>
            </div>
            <Button
              type="button"
              disabled={!gate.canReconcile}
              onClick={() => setReconcileOpen(true)}
            >
              Reconcile statement
            </Button>
          </div>
        </BorderGlow>
      ) : null}

      {detail.bill.reconciliationStatus === "reconciled" && detail.bill.paymentStatus !== "paid" ? (
        <BorderGlow glowColor="var(--color-chart-1)">
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
                Payment Unlocked
              </p>
              <h2 className="mt-0.5 font-bold text-foreground">Statement verified</h2>
              <p className="mt-1 text-sm text-foreground-muted">
                Payment is unlocked. Partial payments are supported.
              </p>
            </div>
            <Button type="button" onClick={() => setPayOpen(true)}>
              Pay remaining bill
            </Button>
          </div>
        </BorderGlow>
      ) : null}

      {detail.bill.paymentStatus === "paid" ? (
        <BorderGlow glowColor="var(--color-income)">
          <div className="flex items-start gap-3 p-6">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-income" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-foreground">Paid in full</h2>
              <p className="mt-1 text-sm text-foreground-muted">
                Payment state is derived from the ledger and will update automatically after a
                reversal.
              </p>
            </div>
          </div>
        </BorderGlow>
      ) : null}

      {reconcileOpen ? (
        <ReconcileConfirmDialog detail={detail} onClose={() => setReconcileOpen(false)} />
      ) : null}
      {payOpen ? (
        <PayBillSheet detail={detail} accounts={accounts} onClose={() => setPayOpen(false)} />
      ) : null}
    </section>
  );
}
