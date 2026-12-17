"use client";

import { formatMinor, formatMinorInput, parseMinor, type EmiPlan } from "@treasury-ops/shared";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { DialogSurface } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { useCardTransactions } from "../hooks/use-card-transactions";
import { useRecordEmiInstallment } from "../hooks/use-emi-mutations";

function toIsoDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

export function RecordEmiInstallmentSheet({
  plan,
  defaultInstallmentNumber,
  open,
  onClose
}: Readonly<{
  plan: EmiPlan;
  defaultInstallmentNumber: number;
  open: boolean;
  onClose: () => void;
}>): ReactNode {
  const titleId = useId();
  const cardTxnsQuery = useCardTransactions(plan.accountId, open);
  const expenseTxns = (cardTxnsQuery.data ?? []).filter((txn) => txn.type === "expense");

  const [installmentNumber, setInstallmentNumber] = useState(String(defaultInstallmentNumber));
  const [principalTransactionId, setPrincipalTransactionId] = useState("");
  const [interestTransactionId, setInterestTransactionId] = useState("");
  const [principalText, setPrincipalText] = useState("");
  const [interestText, setInterestText] = useState("");
  const [billedDate, setBilledDate] = useState(() => toIsoDate(new Date()));
  const [notes, setNotes] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  const recordInstallment = useRecordEmiInstallment();

  if (!open) return null;

  function handleSelectPrincipalTxn(txnId: string): void {
    setPrincipalTransactionId(txnId);
    const txn = expenseTxns.find((item) => item.id === txnId);
    if (txn !== undefined) {
      setPrincipalText(formatMinorInput(txn.amountMinor));
      setBilledDate(toIsoDate(txn.occurredAt));
    }
  }

  function handleSelectInterestTxn(txnId: string): void {
    setInterestTransactionId(txnId);
    const txn = expenseTxns.find((item) => item.id === txnId);
    if (txn !== undefined) {
      setInterestText(formatMinorInput(txn.amountMinor));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorText(null);

    const parsedNumber = Number.parseInt(installmentNumber, 10);
    if (
      !Number.isInteger(parsedNumber) ||
      parsedNumber < 1 ||
      parsedNumber > plan.totalInstallments
    ) {
      setErrorText(`Installment number must be between 1 and ${plan.totalInstallments}.`);
      return;
    }

    let principalMinor: number | undefined;
    if (principalText.trim().length > 0) {
      try {
        principalMinor = parseMinor(principalText);
      } catch {
        setErrorText("Enter a valid INR principal amount.");
        return;
      }
    }

    let interestMinor: number | undefined;
    if (interestText.trim().length > 0) {
      try {
        interestMinor = parseMinor(interestText);
      } catch {
        setErrorText("Enter a valid INR interest amount.");
        return;
      }
    }

    if (principalTransactionId.length === 0 && principalMinor === undefined) {
      setErrorText("Link a posted principal transaction or enter the principal amount.");
      return;
    }

    try {
      await recordInstallment.mutateAsync({
        emiId: plan.id,
        body: {
          installmentNumber: parsedNumber,
          billedAt: new Date(`${billedDate}T00:00:00+05:30`),
          ...(principalMinor === undefined ? {} : { principalMinor }),
          ...(interestMinor === undefined ? {} : { interestMinor }),
          ...(principalTransactionId.length > 0 ? { principalTransactionId } : {}),
          ...(interestTransactionId.length > 0 ? { interestTransactionId } : {}),
          ...(notes.trim().length > 0 ? { notes: notes.trim() } : {})
        }
      });
      toast.success(`Installment #${parsedNumber} linked`);
      setPrincipalTransactionId("");
      setInterestTransactionId("");
      setPrincipalText("");
      setInterestText("");
      setNotes("");
      onClose();
    } catch (error: unknown) {
      setErrorText(error instanceof Error ? error.message : "Could not link installment.");
    }
  }

  return (
    <DialogSurface labelledBy={titleId} onClose={onClose} variant="drawer">
      <div className="space-y-5">
        <div>
          <p className="font-mono text-2xs font-bold uppercase tracking-widest text-accent">
            Billed installment
          </p>
          <h2 id={titleId} className="mt-1 text-xl font-semibold text-foreground">
            Link billed installment
          </h2>
          <p className="mt-1 text-xs text-foreground-muted">
            Attach the posted principal and optional interest entries from{" "}
            {plan.accountName ?? "this card"}. Linking never modifies or duplicates your ledger
            transactions.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="inst-number"
              label="Installment #"
              type="number"
              min={1}
              max={plan.totalInstallments}
              value={installmentNumber}
              onChange={(e) => setInstallmentNumber(e.target.value)}
              required
            />

            <Input
              id="inst-date"
              label="Billed date"
              type="date"
              value={billedDate}
              onChange={(e) => setBilledDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="inst-principal-txn"
              className="block text-xs font-semibold text-foreground"
            >
              Posted principal entry
            </label>
            <select
              id="inst-principal-txn"
              value={principalTransactionId}
              onChange={(e) => handleSelectPrincipalTxn(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
            >
              <option value="">Select posted principal transaction (optional)</option>
              {expenseTxns.map((txn) => (
                <option key={txn.id} value={txn.id}>
                  {toIsoDate(txn.occurredAt)} · {formatMinor(txn.amountMinor)} — {txn.description}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="inst-interest-txn"
              className="block text-xs font-semibold text-foreground"
            >
              Posted interest entry (optional)
            </label>
            <select
              id="inst-interest-txn"
              value={interestTransactionId}
              onChange={(e) => handleSelectInterestTxn(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
            >
              <option value="">None (No-cost EMI / 0 interest)</option>
              {expenseTxns
                .filter((txn) => txn.id !== principalTransactionId)
                .map((txn) => (
                  <option key={txn.id} value={txn.id}>
                    {toIsoDate(txn.occurredAt)} · {formatMinor(txn.amountMinor)} — {txn.description}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="inst-principal-amt"
              label="Principal (₹)"
              value={principalText}
              onChange={(e) => setPrincipalText(e.target.value)}
              placeholder="1925.24"
              inputMode="decimal"
            />

            <Input
              id="inst-interest-amt"
              label="Interest (₹)"
              value={interestText}
              onChange={(e) => setInterestText(e.target.value)}
              placeholder="0.00"
              inputMode="decimal"
            />
          </div>

          <Input
            id="inst-notes"
            label="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Statement cycle note"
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
            <Button type="submit" disabled={recordInstallment.isPending}>
              {recordInstallment.isPending ? "Linking..." : "Save installment"}
            </Button>
          </div>
        </form>
      </div>
    </DialogSurface>
  );
}
