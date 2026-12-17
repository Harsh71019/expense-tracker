"use client";

import {
  EmiPlanStatusSchema,
  formatMinor,
  parseMinor,
  type EmiPlanStatus
} from "@treasury-ops/shared";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { DialogSurface } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAccounts } from "@/features/accounts";

import { useCardTransactions } from "../hooks/use-card-transactions";
import { useCreateEmiPlan } from "../hooks/use-emi-mutations";

function todayIsoDate(): string {
  const now = new Date();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}

export function CreateEmiPlanSheet({
  open,
  onClose
}: Readonly<{ open: boolean; onClose: () => void }>): ReactNode {
  const titleId = useId();
  const accountsQuery = useAccounts();
  const creditCards = (accountsQuery.data ?? []).filter(
    (account) => account.type === "credit_card" && !account.isArchived
  );

  const [accountId, setAccountId] = useState("");
  const effectiveAccountId = accountId || creditCards[0]?.id || "";
  const cardTxnsQuery = useCardTransactions(effectiveAccountId, open);
  const cardTxns = cardTxnsQuery.data ?? [];
  const expenseTxns = cardTxns.filter((txn) => txn.type === "expense");
  const creditTxns = cardTxns.filter((txn) => txn.type === "income");

  const [name, setName] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [principalText, setPrincipalText] = useState("");
  const [totalInstallments, setTotalInstallments] = useState("6");
  const [interestRatePct, setInterestRatePct] = useState("");
  const [startDate, setStartDate] = useState(todayIsoDate);
  const [status, setStatus] = useState<EmiPlanStatus>("active");
  const [purchaseTransactionId, setPurchaseTransactionId] = useState("");
  const [conversionCreditTransactionId, setConversionCreditTransactionId] = useState("");
  const [notes, setNotes] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  const createPlan = useCreateEmiPlan();

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorText(null);

    if (effectiveAccountId.length === 0) {
      setErrorText("Add a credit card account first before creating an EMI plan.");
      return;
    }

    let originalPrincipalMinor: number;
    try {
      originalPrincipalMinor = parseMinor(principalText);
      if (originalPrincipalMinor < 1) {
        setErrorText("Original principal must be greater than ₹0.00.");
        return;
      }
    } catch {
      setErrorText("Enter a valid INR principal amount (e.g. 24000 or 24000.00).");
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

    let interestRateBps: number | undefined;
    if (interestRatePct.trim().length > 0) {
      const rate = Number.parseFloat(interestRatePct.trim());
      if (!Number.isFinite(rate) || rate < 0 || rate > 1000) {
        setErrorText("Enter a valid annual interest rate percentage (e.g. 15.99).");
        return;
      }
      interestRateBps = Math.round(rate * 100);
    }

    try {
      await createPlan.mutateAsync({
        accountId: effectiveAccountId,
        name: name.trim(),
        ...(merchantName.trim().length > 0 ? { merchantName: merchantName.trim() } : {}),
        originalPrincipalMinor,
        totalInstallments: parsedInstallments,
        ...(interestRateBps === undefined ? {} : { interestRateBps }),
        startDate: new Date(`${startDate}T00:00:00+05:30`),
        status,
        ...(purchaseTransactionId.length > 0 ? { purchaseTransactionId } : {}),
        ...(conversionCreditTransactionId.length > 0 ? { conversionCreditTransactionId } : {}),
        ...(notes.trim().length > 0 ? { notes: notes.trim() } : {})
      });
      toast.success("EMI plan created");
      setName("");
      setMerchantName("");
      setPrincipalText("");
      setTotalInstallments("6");
      setInterestRatePct("");
      setPurchaseTransactionId("");
      setConversionCreditTransactionId("");
      setNotes("");
      onClose();
    } catch (error: unknown) {
      setErrorText(error instanceof Error ? error.message : "Could not create EMI plan.");
    }
  }

  return (
    <DialogSurface labelledBy={titleId} onClose={onClose} variant="drawer">
      <div className="space-y-5">
        <div>
          <p className="font-mono text-2xs font-bold uppercase tracking-widest text-accent">
            Credit card EMI
          </p>
          <h2 id={titleId} className="mt-1 text-xl font-semibold text-foreground">
            New EMI plan
          </h2>
          <p className="mt-1 text-xs text-foreground-muted">
            Link to your credit card and optionally attach the posted purchase or conversion credit.
            Remaining principal stays within the card liability.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="emi-card" className="block text-xs font-semibold text-foreground">
              Credit card
            </label>
            <select
              id="emi-card"
              value={effectiveAccountId}
              onChange={(e) => {
                setAccountId(e.target.value);
                setPurchaseTransactionId("");
                setConversionCreditTransactionId("");
              }}
              required
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
            >
              {creditCards.length === 0 ? (
                <option value="">No credit cards available</option>
              ) : (
                creditCards.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <Input
            id="emi-name"
            label="Plan name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Amazon Pay ICICI — Sony WH-1000XM5"
            required
            maxLength={120}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="emi-principal"
              label="Original principal (₹)"
              value={principalText}
              onChange={(e) => setPrincipalText(e.target.value)}
              placeholder="18500.00"
              inputMode="decimal"
              required
            />

            <Input
              id="emi-installments"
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
              id="emi-start-date"
              label="Start date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />

            <Input
              id="emi-rate"
              label="Interest % p.a. (opt.)"
              value={interestRatePct}
              onChange={(e) => setInterestRatePct(e.target.value)}
              placeholder="15.99"
              inputMode="decimal"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="emi-merchant"
              label="Merchant (opt.)"
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder="Amazon"
              maxLength={120}
            />

            <div className="space-y-1.5">
              <label htmlFor="emi-status" className="block text-xs font-semibold text-foreground">
                Status
              </label>
              <select
                id="emi-status"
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

          <div className="space-y-1.5">
            <label
              htmlFor="emi-purchase-txn"
              className="block text-xs font-semibold text-foreground"
            >
              Original purchase transaction (optional)
            </label>
            <select
              id="emi-purchase-txn"
              value={purchaseTransactionId}
              onChange={(e) => setPurchaseTransactionId(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
            >
              <option value="">Link later</option>
              {expenseTxns.map((txn) => (
                <option key={txn.id} value={txn.id}>
                  {formatMinor(txn.amountMinor)} — {txn.description}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="emi-conversion-txn"
              className="block text-xs font-semibold text-foreground"
            >
              Conversion credit transaction (optional)
            </label>
            <select
              id="emi-conversion-txn"
              value={conversionCreditTransactionId}
              onChange={(e) => setConversionCreditTransactionId(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
            >
              <option value="">None / link later</option>
              {creditTxns.map((txn) => (
                <option key={txn.id} value={txn.id}>
                  {formatMinor(txn.amountMinor)} — {txn.description}
                </option>
              ))}
            </select>
          </div>

          <Input
            id="emi-notes"
            label="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="No-cost EMI / reference code"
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
            <Button type="submit" disabled={createPlan.isPending || creditCards.length === 0}>
              {createPlan.isPending ? "Saving..." : "Create EMI plan"}
            </Button>
          </div>
        </form>
      </div>
    </DialogSurface>
  );
}
