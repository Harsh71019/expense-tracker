import type { Account, CreditCardBill } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Money } from "@/components/ui/money";

import { billProgress, dueLabel, formatBillDate } from "../model/bill-presentation";

function statusText(bill: CreditCardBill): string {
  if (bill.paymentStatus === "paid") return "Paid";
  if (bill.reconciliationStatus === "awaiting_statement") return "Statement required";
  return bill.paymentStatus === "partial" ? "Part-paid" : "Ready to pay";
}

function statusBadgeClass(bill: CreditCardBill): string {
  if (bill.paymentStatus === "paid") {
    return "border-income/30 bg-income/10 text-income";
  }
  if (bill.reconciliationStatus === "awaiting_statement") {
    return "border-warning/30 bg-warning/10 text-warning";
  }
  return "border-accent/30 bg-accent-glow/60 text-accent";
}

function spotlightForBill(bill: CreditCardBill): string {
  if (bill.paymentStatus === "paid") return "var(--color-income)";
  if (bill.reconciliationStatus === "awaiting_statement") return "var(--color-warning)";
  return "var(--color-accent)";
}

export function BillCard({
  bill,
  account,
  onPay
}: Readonly<{
  bill: CreditCardBill;
  account: Account | undefined;
  onPay?: () => void;
}>): ReactNode {
  const progress = billProgress(bill);
  const canQuickPay =
    onPay !== undefined &&
    account !== undefined &&
    bill.reconciliationStatus === "reconciled" &&
    bill.paymentStatus !== "paid" &&
    bill.remainingMinor > 0;
  return (
    <SpotlightCard
      as="article"
      spotlightColor={spotlightForBill(bill)}
      className="flex h-full flex-col justify-between p-5 sm:p-6"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-foreground">
              {account?.name ?? "Credit card"}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              {formatBillDate(bill.cycleStart)} – {formatBillDate(bill.cycleEnd)}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-2xs font-bold tracking-wide uppercase ${statusBadgeClass(bill)}`}
          >
            {statusText(bill)}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4">
          <div>
            <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
              Remaining
            </p>
            <div className="mt-1">
              <Money minor={bill.remainingMinor} size="lg" />
            </div>
          </div>
          <div className="text-right">
            <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
              Due date
            </p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {formatBillDate(bill.dueDate)}
            </p>
            <p className="mt-0.5 text-xs text-foreground-muted">{dueLabel(bill)}</p>
          </div>
        </div>

        <div className="mt-5">
          <div
            role="progressbar"
            aria-label={`${progress}% of bill paid`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-foreground-muted">
            <span>
              Paid <Money minor={bill.paidMinor} size="sm" />
            </span>
            <span>
              Bill <Money minor={bill.amountDueMinor} size="sm" />
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-line pt-4">
        <Link
          href={`/bills/${bill.id}`}
          className="flex items-center gap-1.5 text-sm font-semibold text-accent hover:text-accent-strong"
        >
          Open bill
          <span aria-hidden="true">→</span>
        </Link>
        {canQuickPay ? (
          <Button type="button" size="sm" variant="secondary" onClick={onPay}>
            Pay
          </Button>
        ) : null}
      </div>
    </SpotlightCard>
  );
}
