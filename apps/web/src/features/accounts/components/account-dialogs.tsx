"use client";

import {
  UpdateAccountSchema,
  type AccountOverviewItem,
  type AccountType
} from "@treasury-ops/shared";
import { X } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { DialogSurface } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { userErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";

import { useArchiveAccount } from "../hooks/use-archive-account";
import { useCreateAccount } from "../hooks/use-create-account";
import { useUpdateAccount } from "../hooks/use-update-account";
import { useUpdateCreditCardConfig } from "../hooks/use-update-credit-card-config";
import { parseCreateAccountInput, parseCreditCardConfigInput } from "../model/account-form";
import { ACCOUNT_TYPE_LIST } from "./account-type-meta";

type CreateAccountDialogProps = Readonly<{
  onClose: () => void;
}>;

export function CreateAccountDialog({ onClose }: CreateAccountDialogProps): ReactNode {
  const createAccount = useCreateAccount();
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [amountMinor, setAmountMinor] = useState(0);
  const [direction, setDirection] = useState<"available" | "owed">("available");
  const [statementDay, setStatementDay] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [error, setError] = useState<string>();

  function selectType(nextType: AccountType): void {
    setType(nextType);
    if (nextType === "credit_card") {
      setDirection("owed");
    } else {
      setDirection("available");
      setStatementDay("");
      setDueDay("");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = parseCreateAccountInput({
      name,
      type,
      amountMinor,
      direction,
      statementDay,
      dueDay
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the account details.");
      return;
    }
    try {
      await createAccount.mutateAsync(parsed.data);
      toast.success("Account created");
      onClose();
    } catch (caught: unknown) {
      const message = userErrorMessage(caught, "Could not create this account.");
      setError(message);
      toast.error(message);
    }
  }

  return (
    <DialogSurface
      labelledBy="create-account-title"
      onClose={onClose}
      variant="drawer"
      floating
      panelClassName="sm:max-w-lg"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            New Account
          </p>
          <h2 id="create-account-title" className="mt-0.5 text-xl font-bold text-foreground">
            Add a treasury account
          </h2>
          <p className="mt-1 text-xs text-foreground-muted">
            Every transaction, transfer, and statement import lands in an account.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-8 w-8 place-items-center rounded-full border border-line text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-5">
        <div className="space-y-2">
          <span className="block font-mono text-2xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
            Account type
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ACCOUNT_TYPE_LIST.map((item) => {
              const Icon = item.icon;
              const selected = type === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => selectType(item.value)}
                  className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition-all ${
                    selected
                      ? "border-accent bg-accent/12 text-foreground shadow-sm"
                      : "border-line bg-surface-muted/35 text-foreground-muted hover:border-line-strong hover:text-foreground"
                  }`}
                >
                  <Icon
                    className="h-4 w-4"
                    style={{ color: selected ? item.color : undefined }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold">{item.label}</span>
                  <span className="line-clamp-1 text-2xs opacity-75">{item.shortDesc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Input
          id="new-account-name"
          label="Account name"
          placeholder={
            type === "credit_card" ? "e.g. HDFC Regalia Gold" : "e.g. HDFC Salary Savings"
          }
          value={name}
          onChange={(event) => setName(event.target.value)}
          data-autofocus
          required
        />

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
              Opening balance
            </span>
            <div className="inline-flex rounded-full border border-line bg-surface-muted/50 p-0.5 text-2xs font-semibold">
              <button
                type="button"
                onClick={() => setDirection("available")}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  direction === "available"
                    ? "bg-income/20 text-income"
                    : "text-foreground-muted hover:text-foreground"
                }`}
              >
                Available
              </button>
              <button
                type="button"
                onClick={() => setDirection("owed")}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  direction === "owed"
                    ? "bg-expense/20 text-expense"
                    : "text-foreground-muted hover:text-foreground"
                }`}
              >
                Owed
              </button>
            </div>
          </div>

          <AmountInput
            id="new-account-opening-balance"
            label="Opening balance"
            value={amountMinor}
            onChange={setAmountMinor}
          />
        </div>

        {type === "credit_card" ? (
          <div className="space-y-3 rounded-2xl border border-line bg-surface-muted/35 p-4">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-accent uppercase">
                Billing Cycle
              </p>
              <p className="mt-0.5 text-xs text-foreground-muted">
                Used to generate monthly credit card statement bills automatically.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                id="new-card-statement-day"
                label="Statement day (1–31)"
                type="number"
                min={1}
                max={31}
                placeholder="15"
                value={statementDay}
                onChange={(event) => setStatementDay(event.target.value)}
                required
              />
              <Input
                id="new-card-due-day"
                label="Due day (1–31)"
                type="number"
                min={1}
                max={31}
                placeholder="5"
                value={dueDay}
                onChange={(event) => setDueDay(event.target.value)}
                required
              />
            </div>
          </div>
        ) : null}

        {error !== undefined ? (
          <p
            role="alert"
            className="rounded-xl border border-expense/30 bg-expense/10 px-3 py-2 text-xs text-expense"
          >
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={createAccount.isPending}>
            {createAccount.isPending ? "Creating…" : "Create account"}
          </Button>
        </div>
      </form>
    </DialogSurface>
  );
}

type RenameAccountDialogProps = Readonly<{
  account: AccountOverviewItem;
  onClose: () => void;
}>;

export function RenameAccountDialog({ account, onClose }: RenameAccountDialogProps): ReactNode {
  const updateAccount = useUpdateAccount();
  const [name, setName] = useState(account.name);
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = UpdateAccountSchema.safeParse({ name });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid account name.");
      return;
    }
    try {
      await updateAccount.mutateAsync({ accountId: account.id, input: parsed.data });
      toast.success("Account renamed");
      onClose();
    } catch (caught: unknown) {
      const message = userErrorMessage(caught, "Could not rename this account.");
      setError(message);
      toast.error(message);
    }
  }

  return (
    <DialogSurface labelledBy="rename-account-title" onClose={onClose} panelClassName="max-w-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            Rename Account
          </p>
          <h2 id="rename-account-title" className="mt-0.5 text-lg font-bold text-foreground">
            {account.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-8 w-8 place-items-center rounded-full border border-line text-foreground-muted hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <Input
          id="rename-account-input"
          label="New name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          data-autofocus
          required
        />
        {error !== undefined ? (
          <p
            role="alert"
            className="rounded-xl border border-expense/30 bg-expense/10 px-3 py-2 text-xs text-expense"
          >
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={updateAccount.isPending}>
            {updateAccount.isPending ? "Saving…" : "Save name"}
          </Button>
        </div>
      </form>
    </DialogSurface>
  );
}

type CardCycleDialogProps = Readonly<{
  account: AccountOverviewItem;
  onClose: () => void;
}>;

export function CardCycleDialog({ account, onClose }: CardCycleDialogProps): ReactNode {
  const updateCardConfig = useUpdateCreditCardConfig();
  const [statementDay, setStatementDay] = useState(
    account.creditCardConfig?.statementDay.toString() ?? ""
  );
  const [dueDay, setDueDay] = useState(account.creditCardConfig?.dueDay.toString() ?? "");
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = parseCreditCardConfigInput({ statementDay, dueDay });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the billing cycle days.");
      return;
    }
    try {
      await updateCardConfig.mutateAsync({ accountId: account.id, config: parsed.data });
      toast.success("Billing cycle updated");
      onClose();
    } catch (caught: unknown) {
      const message = userErrorMessage(caught, "Could not update the billing cycle.");
      setError(message);
      toast.error(message);
    }
  }

  return (
    <DialogSurface labelledBy="card-cycle-title" onClose={onClose} panelClassName="max-w-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            Credit Card Cycle
          </p>
          <h2 id="card-cycle-title" className="mt-0.5 text-lg font-bold text-foreground">
            {account.name}
          </h2>
          <p className="mt-1 text-xs text-foreground-muted">
            Choose the statement generation day and payment due day of each month.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-8 w-8 place-items-center rounded-full border border-line text-foreground-muted hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input
            id="edit-statement-day"
            label="Statement day (1–31)"
            type="number"
            min={1}
            max={31}
            value={statementDay}
            onChange={(event) => setStatementDay(event.target.value)}
            data-autofocus
            required
          />
          <Input
            id="edit-due-day"
            label="Due day (1–31)"
            type="number"
            min={1}
            max={31}
            value={dueDay}
            onChange={(event) => setDueDay(event.target.value)}
            required
          />
        </div>
        {error !== undefined ? (
          <p
            role="alert"
            className="rounded-xl border border-expense/30 bg-expense/10 px-3 py-2 text-xs text-expense"
          >
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={updateCardConfig.isPending}>
            {updateCardConfig.isPending ? "Saving…" : "Save cycle"}
          </Button>
        </div>
      </form>
    </DialogSurface>
  );
}

type ArchiveAccountDialogProps = Readonly<{
  account: AccountOverviewItem;
  onClose: () => void;
}>;

export function ArchiveAccountDialog({ account, onClose }: ArchiveAccountDialogProps): ReactNode {
  const archiveAccount = useArchiveAccount();
  const [error, setError] = useState<string>();

  async function confirmArchive(): Promise<void> {
    try {
      await archiveAccount.mutateAsync(account.id);
      toast.success("Account archived");
      onClose();
    } catch (caught: unknown) {
      const message = userErrorMessage(caught, "Could not archive this account.");
      setError(message);
      toast.error(message);
    }
  }

  return (
    <DialogSurface
      labelledBy="archive-account-title"
      describedBy="archive-account-desc"
      onClose={onClose}
      role="alertdialog"
      panelClassName="max-w-md"
    >
      <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-expense uppercase">
        Archive Account
      </p>
      <h2 id="archive-account-title" className="mt-1 text-lg font-bold text-foreground">
        Archive {account.name}?
      </h2>
      <p id="archive-account-desc" className="mt-2 text-sm text-foreground-muted">
        Past transactions and ledger history stay intact, and reversals remain supported. New
        transactions and transfers will no longer target this account.
      </p>
      {error !== undefined ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-expense/30 bg-expense/10 px-3 py-2 text-xs text-expense"
        >
          {error}
        </p>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose} data-autofocus>
          Cancel
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={confirmArchive}
          disabled={archiveAccount.isPending}
        >
          {archiveAccount.isPending ? "Archiving…" : "Archive account"}
        </Button>
      </div>
    </DialogSurface>
  );
}
