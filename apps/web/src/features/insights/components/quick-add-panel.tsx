"use client";

import { CreateTransactionSchema, type Account, type TransactionType } from "@treasury-ops/shared";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { RubberSegment, SpotlightCard } from "@/components/bits";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useCreateTxn } from "@/features/quick-add";
import { userErrorMessage } from "@/lib/errors";
import { generateRequestId } from "@/lib/request-id";
import { toast } from "@/lib/toast";

const TXN_TYPE_OPTIONS = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" }
] as const;

type QuickAddPanelProps = Readonly<{ accounts: Account[] }>;

export function QuickAddPanel({ accounts }: QuickAddPanelProps): ReactNode {
  const create = useCreateTxn();
  const [idempotencyKey, setIdempotencyKey] = useState(generateRequestId);
  const [type, setType] = useState<TransactionType>("expense");
  const [amountMinor, setAmountMinor] = useState(0);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string>();
  const [justAdded, setJustAdded] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (justAdded) return;
    const parsed = CreateTransactionSchema.safeParse({
      accountId,
      type,
      amountMinor,
      occurredAt: new Date(),
      description,
      tags: []
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the transaction details.");
      return;
    }
    setError(undefined);
    try {
      await create.mutateAsync({ ...parsed.data, idempotencyKey });
      toast.success("Added to your ledger");
      setAmountMinor(0);
      setDescription("");
      setJustAdded(true);
      setIdempotencyKey(generateRequestId());
      setTimeout(() => setJustAdded(false), 1600);
    } catch (caught: unknown) {
      setError(userErrorMessage(caught, "Could not record this transaction."));
    }
  }

  const valid = amountMinor > 0 && description.trim() !== "" && accountId !== "";

  return (
    <SpotlightCard
      spotlightColor={type === "income" ? "var(--color-income)" : "var(--color-accent)"}
      spotlightSize={440}
      className="sticky top-10 p-6"
    >
      <h2 className="text-lg font-bold tracking-tight text-foreground">Quick add</h2>
      <p className="mt-1 text-sm text-foreground-muted">Log a transaction in seconds.</p>

      <form className="mt-5 space-y-5" onSubmit={submit}>
        <RubberSegment
          options={TXN_TYPE_OPTIONS}
          value={type}
          onChange={setType}
          ariaLabel="Transaction type"
          size="md"
          className="w-full"
        />

        <AmountInput
          id="quick-add-amount"
          label="Amount"
          value={amountMinor}
          onChange={setAmountMinor}
        />

        <div className="flex flex-col gap-1.5 font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase">
          <span>Account</span>
          <Select
            name="accountId"
            aria-label="Account"
            options={accounts.map((account) => ({
              value: account.id,
              label: account.name
            }))}
            value={accountId}
            onChange={setAccountId}
          />
        </div>

        <Input
          id="quick-add-description"
          name="description"
          autoComplete="off"
          label="Description"
          placeholder="e.g. Coffee…"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={500}
        />

        {error === undefined ? null : (
          <p role="alert" className="text-sm text-expense">
            {error}
          </p>
        )}

        <Button
          type="submit"
          className="w-full py-3"
          disabled={create.isPending || (!valid && !justAdded)}
        >
          {justAdded ? "✓ Added" : create.isPending ? "Adding…" : "Add transaction"}
        </Button>
        <p className="text-center font-mono text-2xs text-foreground-muted">
          Safe to tap once — duplicate submits are ignored this session.
        </p>
      </form>
    </SpotlightCard>
  );
}
