"use client";

import {
  EmiPlanStatusSchema,
  formatMinor,
  formatMinorInput,
  parseMinor,
  type EmiPlan,
  type EmiPlanStatus
} from "@treasury-ops/shared";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { DialogSurface } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { useCardTransactions } from "../hooks/use-card-transactions";
import { useUpdateEmiPlan } from "../hooks/use-emi-mutations";

export function EditEmiPlanSheet({
  plan,
  open,
  onClose
}: Readonly<{ plan: EmiPlan; open: boolean; onClose: () => void }>): ReactNode {
  const titleId = useId();
  const cardTxnsQuery = useCardTransactions(plan.accountId, open);
  const cardTxns = cardTxnsQuery.data ?? [];
  const expenseTxns = cardTxns.filter((txn) => txn.type === "expense");
  const creditTxns = cardTxns.filter((txn) => txn.type === "income");

  const [name, setName] = useState(plan.name);
  const [merchantName, setMerchantName] = useState(plan.merchantName ?? "");
  const [principalText, setPrincipalText] = useState(formatMinorInput(plan.originalPrincipalMinor));
  const [totalInstallments, setTotalInstallments] = useState(String(plan.totalInstallments));
  const [interestRatePct, setInterestRatePct] = useState(
    plan.interestRateBps !== null ? (plan.interestRateBps / 100).toString() : ""
  );
  const [status, setStatus] = useState<EmiPlanStatus>(plan.status);
  const [purchaseTransactionId, setPurchaseTransactionId] = useState(
    plan.purchaseTransactionId ?? ""
  );
  const [conversionCreditTransactionId, setConversionCreditTransactionId] = useState(
    plan.conversionCreditTransactionId ?? ""
  );
  const [notes, setNotes] = useState(plan.notes ?? "");
  const [errorText, setErrorText] = useState<string | null>(null);

  const updatePlan = useUpdateEmiPlan();

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorText(null);

    let originalPrincipalMinor: number;
    try {
      originalPrincipalMinor = parseMinor(principalText);
      if (originalPrincipalMinor < 1) {
        setErrorText("Original principal must be greater than ₹0.00.");
        return;
      }
    } catch {
      setErrorText("Enter a valid INR principal amount.");
      return;
    }

    const parsedInstallments = Number.parseInt(totalInstallments, 10);
    if (
      !Number.isInteger(parsedInstallments) ||
      parsedInstallments < 1 ||
      parsedInstallments > 120
    ) {
      setErrorText("Total installments must be a whole number between 1 and 120.");
      return;
    }

    let interestRateBps: number | null = null;
    if (interestRatePct.trim().length > 0) {
      const rate = Number.parseFloat(interestRatePct.trim());
      if (!Number.isFinite(rate) || rate < 0 || rate > 1000) {
        setErrorText("Enter a valid annual interest rate percentage.");
        return;
      }
      interestRateBps = Math.round(rate * 100);
    }

    try {
      await updatePlan.mutateAsync({
        emiId: plan.id,
        body: {
          name: name.trim(),
          merchantName: merchantName.trim().length > 0 ? merchantName.trim() : null,
          originalPrincipalMinor,
          totalInstallments: parsedInstallments,
          interestRateBps,
          status,
          purchaseTransactionId: purchaseTransactionId.length > 0 ? purchaseTransactionId : null,
          conversionCreditTransactionId:
            conversionCreditTransactionId.length > 0 ? conversionCreditTransactionId : null,
          notes: notes.trim().length > 0 ? notes.trim() : null
        }
      });
      toast.success("EMI plan updated");
      onClose();
    } catch (error: unknown) {
      setErrorText(error instanceof Error ? error.message : "Could not update EMI plan.");
    }
  }

  return (
    <DialogSurface labelledBy={titleId} onClose={onClose} variant="drawer">
      <div className="space-y-5">
        <div>
          <p className="font-mono text-2xs font-bold uppercase tracking-widest text-accent">
            Update plan
          </p>
          <h2 id={titleId} className="mt-1 text-xl font-semibold text-foreground">
            Edit EMI plan
          </h2>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <Input
            id="edit-emi-name"
            label="Plan name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={120}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="edit-emi-principal"
              label="Original principal (₹)"
              value={principalText}
              onChange={(e) => setPrincipalText(e.target.value)}
              inputMode="decimal"
              required
            />

            <Input
              id="edit-emi-installments"
              label="Installments"
              type="number"
              min={1}
              max={120}
              value={totalInstallments}
              onChange={(e) => setTotalInstallments(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="edit-emi-merchant"
              label="Merchant"
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              maxLength={120}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="edit-emi-status"
                className="block text-xs font-semibold text-foreground"
              >
                Status
              </label>
              <select
                id="edit-emi-status"
                value={status}
                onChange={(e) => setStatus(EmiPlanStatusSchema.parse(e.target.value))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <Input
            id="edit-emi-rate"
            label="Interest % p.a. (opt.)"
            value={interestRatePct}
            onChange={(e) => setInterestRatePct(e.target.value)}
            inputMode="decimal"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="edit-emi-purchase-txn"
              className="block text-xs font-semibold text-foreground"
            >
              Original purchase transaction
            </label>
            <select
              id="edit-emi-purchase-txn"
              value={purchaseTransactionId}
              onChange={(e) => setPurchaseTransactionId(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
            >
              <option value="">Not linked</option>
              {expenseTxns.map((txn) => (
                <option key={txn.id} value={txn.id}>
                  {formatMinor(txn.amountMinor)} — {txn.description}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-emi-conversion-txn"
              className="block text-xs font-semibold text-foreground"
            >
              Conversion credit transaction
            </label>
            <select
              id="edit-emi-conversion-txn"
              value={conversionCreditTransactionId}
              onChange={(e) => setConversionCreditTransactionId(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
            >
              <option value="">Not linked</option>
              {creditTxns.map((txn) => (
                <option key={txn.id} value={txn.id}>
                  {formatMinor(txn.amountMinor)} — {txn.description}
                </option>
              ))}
            </select>
          </div>

          <Input
            id="edit-emi-notes"
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
          />

          {errorText !== null ? (
            <p
              role="alert"
              className="rounded-xl border border-expense/30 bg-expense/10 px-3 py-2 text-xs text-expense"
            >
              {errorText}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={updatePlan.isPending}>
              {updatePlan.isPending ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </div>
    </DialogSurface>
  );
}
