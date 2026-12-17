"use client";

import {
  formatSignedCompactMinor,
  type CreateTransaction,
  type QuickPresetItem,
  type QuickPresetsResponse
} from "@treasury-ops/shared";
import { Zap } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { ReactNode } from "react";

import { RubberSegment } from "@/components/bits";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAccounts } from "@/features/accounts";
import { CategoryPicker, useCategories } from "@/features/categories";
import { toDatetimeLocalValue } from "@/lib/datetime-local";
import { userErrorMessage, ValidationError } from "@/lib/errors";
import { generateRequestId } from "@/lib/request-id";
import { toast } from "@/lib/toast";

import { useCreateTxn } from "../hooks/use-create-txn";
import { useQuickPresets } from "../hooks/use-quick-presets";
import { fieldErrorName, parseCreateTransactionInput } from "../model/quick-add-form";
import { AccountSetup } from "./account-setup";

type QuickAddFormProps = Readonly<{
  initialPresets?: QuickPresetsResponse | null | undefined;
}>;

export function QuickAddForm({ initialPresets }: QuickAddFormProps = {}): ReactNode {
  const [idempotencyKey, setIdempotencyKey] = useState(generateRequestId);
  const accounts = useAccounts();
  const categories = useCategories();
  const presetsQuery = useQuickPresets(initialPresets);
  const create = useCreateTxn();
  const form = useForm<CreateTransaction>({
    defaultValues: {
      type: "expense",
      amountMinor: 0,
      occurredAt: new Date(),
      description: "",
      tags: []
    }
  });
  const type = form.watch("type");

  async function submit(values: CreateTransaction): Promise<void> {
    const parsed = parseCreateTransactionInput(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const name = fieldErrorName(issue.path.join("."));
        if (name !== null) {
          form.setError(name, { message: issue.message });
        }
      }
      return;
    }
    try {
      await create.mutateAsync({ ...parsed.data, idempotencyKey });
      toast.success("Transaction recorded in ledger");
      form.reset({
        type: "expense",
        amountMinor: 0,
        occurredAt: new Date(),
        description: "",
        tags: []
      });
      setIdempotencyKey(generateRequestId());
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        for (const field of error.fields) {
          const name = fieldErrorName(field.path);
          if (name !== null) {
            form.setError(name, { message: field.message });
          }
        }
      } else {
        toast.error(userErrorMessage(error, "Could not record this transaction."));
      }
    }
  }

  if (accounts.isLoading) {
    return (
      <div className="glass-card rounded-3xl p-6 sm:p-8">
        <p className="text-sm text-foreground-muted">Loading your accounts…</p>
      </div>
    );
  }

  if ((accounts.data ?? []).filter((account) => !account.isArchived).length === 0) {
    return <AccountSetup />;
  }

  function applyPreset(preset: QuickPresetItem): void {
    form.setValue("type", preset.type, { shouldValidate: true });
    form.setValue("amountMinor", preset.amountMinor, { shouldValidate: true });
    form.setValue("accountId", preset.accountId, { shouldValidate: true });
    form.setValue("categoryId", preset.categoryId ?? undefined, { shouldValidate: true });
    form.setValue("description", preset.description, { shouldValidate: true });
  }

  const presets = (presetsQuery.data ?? initialPresets)?.presets ?? [];

  return (
    <div className="space-y-4">
      {presets.length > 0 ? (
        <div className="glass-card rounded-3xl p-4">
          <p className="mb-2.5 flex items-center gap-1.5 font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            <Zap className="h-3.5 w-3.5 text-accent" /> 1-Tap Recent Presets
          </p>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line bg-surface-muted/50 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:bg-accent-glow/40"
              >
                <span className="max-w-36 truncate font-semibold">{preset.description}</span>
                <span className="tnum font-mono text-2xs text-foreground-muted">
                  {formatSignedCompactMinor(preset.amountMinor)}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <form
        onSubmit={form.handleSubmit(submit)}
        className="glass-card space-y-6 rounded-3xl p-5 sm:p-7"
      >
        <RubberSegment<"expense" | "income">
          ariaLabel="Transaction type"
          value={type}
          onChange={(value) => {
            form.setValue("type", value, { shouldValidate: true });
            const currentCategoryId = form.getValues("categoryId");
            if (currentCategoryId === undefined) return;
            const stillEligible = (categories.data ?? []).some(
              (category) =>
                category.id === currentCategoryId && category.kind === value && !category.isArchived
            );
            if (!stillEligible) {
              form.setValue("categoryId", undefined, { shouldValidate: true });
            }
          }}
          options={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" }
          ]}
          size="lg"
          className="w-full justify-center"
        />
        <AmountInput
          id="amountMinor"
          label="Amount"
          value={form.watch("amountMinor")}
          onChange={(amountMinor) =>
            form.setValue("amountMinor", amountMinor, { shouldValidate: true })
          }
          {...(form.formState.errors.amountMinor?.message === undefined
            ? {}
            : { error: form.formState.errors.amountMinor.message })}
        />
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
            <span>Account</span>
            <Select
              aria-label="Account"
              name="accountId"
              options={[
                { value: "", label: "Choose account" },
                ...(accounts.data ?? [])
                  .filter((account) => !account.isArchived)
                  .map((account) => ({ value: account.id, label: account.name }))
              ]}
              placeholder="Choose account"
              value={form.watch("accountId") ?? ""}
              onChange={(val) => form.setValue("accountId", val, { shouldValidate: true })}
            />
            {form.formState.errors.accountId?.message === undefined ? null : (
              <span className="text-expense font-mono text-2xs normal-case mt-1.5 rounded-lg border border-expense/25 bg-expense/10 px-2.5 py-0.5 self-start">
                {form.formState.errors.accountId.message}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-1.5 font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
            <span>Category</span>
            <CategoryPicker
              categories={categories.data ?? []}
              type={type}
              value={form.watch("categoryId")}
              onChange={(categoryId) =>
                form.setValue("categoryId", categoryId, { shouldValidate: true })
              }
              description={form.watch("description")}
              occurredAt={form.watch("occurredAt")}
              allowUncategorized
              label="Category"
            />
          </div>
        </div>
        <div className="flex flex-col">
          <Input
            id="description"
            label="What was it?"
            placeholder="Chai near the station…"
            autoComplete="off"
            {...form.register("description")}
          />
          {form.formState.errors.description?.message === undefined ? null : (
            <p className="text-expense font-mono text-2xs mt-1.5 rounded-lg border border-expense/25 bg-expense/10 px-2.5 py-0.5 self-start">
              {form.formState.errors.description.message}
            </p>
          )}
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
            <span>When</span>
            <DatePicker
              name="occurredAt"
              aria-label="When"
              placeholder="When"
              includeTime
              value={toDatetimeLocalValue(form.watch("occurredAt"))}
              onChange={(val) =>
                form.setValue("occurredAt", val ? new Date(val) : new Date(), {
                  shouldValidate: true
                })
              }
            />
          </div>
          <Input
            id="tags"
            label="Tags (optional)"
            name="tags"
            placeholder="food, commute…"
            autoComplete="off"
            value={form.watch("tags").join(", ")}
            onChange={(event) =>
              form.setValue(
                "tags",
                event.target.value
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter((tag) => tag !== ""),
                { shouldValidate: true }
              )
            }
          />
        </div>
        {create.isError && !(create.error instanceof ValidationError) ? (
          <p
            role="alert"
            className="text-expense border border-expense/20 bg-expense/10 px-3.5 py-2.5 rounded-lg font-mono text-2xs font-semibold text-center"
          >
            Could not save. Your entry is still ready to retry.
          </p>
        ) : null}
        {create.isSuccess ? (
          <p
            role="status"
            className="text-income border border-income/20 bg-income/10 px-3.5 py-2.5 rounded-lg font-mono text-2xs font-semibold text-center animate-fade-in"
          >
            Saved to your ledger.
          </p>
        ) : null}
        <div className="sticky bottom-[calc(var(--mobile-nav-height)+0.75rem+env(safe-area-inset-bottom,0px))] z-20 -mx-5 border-t border-line bg-surface-elevated/95 p-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          <Button type="submit" className="w-full py-3" disabled={create.isPending}>
            {create.isPending ? "Posting safely…" : "Add to ledger"}
          </Button>
        </div>
      </form>
    </div>
  );
}
