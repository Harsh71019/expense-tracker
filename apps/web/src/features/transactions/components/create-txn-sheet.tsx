"use client";

import {
  CreateTransactionSchema,
  formatMinor,
  formatMinorInput,
  parseMinor,
  type AccountType,
  type CreateTransaction
} from "@treasury-ops/shared";
import { ArrowDownLeft, ArrowUpRight, Lock, Plus, RotateCcw, Tag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";

import { evaluateMathExpression } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { DialogSurface } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAccounts } from "@/features/accounts";
import { CategoryPicker, useCategories } from "@/features/categories";
import { useCreateTxn } from "@/features/quick-add";
import { toDatetimeLocalValue } from "@/lib/datetime-local";
import { userErrorMessage, ValidationError } from "@/lib/errors";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import { generateRequestId } from "@/lib/request-id";
import { toast } from "@/lib/toast";

const QUICK_AMOUNT_PRESETS = [
  { rupees: 100, label: "+₹100" },
  { rupees: 500, label: "+₹500" },
  { rupees: 1000, label: "+₹1k" }
] as const;

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: "Bank",
  credit_card: "Credit card",
  cash: "Cash",
  wallet: "Wallet",
  investment: "Investment"
};

const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 40;

function fieldErrorName(path: string): keyof CreateTransaction | null {
  if (
    path === "accountId" ||
    path === "categoryId" ||
    path === "type" ||
    path === "amountMinor" ||
    path === "occurredAt" ||
    path === "description" ||
    path === "tags"
  ) {
    return path;
  }
  return null;
}

function formatSignedMinor(amountMinor: number): string {
  if (amountMinor < 0) return `−${formatMinor(Math.abs(amountMinor))}`;
  return formatMinor(amountMinor);
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getYesterdayDate(): Date {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return date;
}

function parseTagCandidate(raw: string): string {
  return raw.trim().replace(/^#+/, "").slice(0, MAX_TAG_LENGTH);
}

export function CreateTxnSheet({
  onClose,
  initialAccountId
}: Readonly<{ onClose: () => void; initialAccountId?: string }>): ReactNode {
  const [idempotencyKey, setIdempotencyKey] = useState(generateRequestId);
  const accounts = useAccounts();
  const categories = useCategories();
  const create = useCreateTxn();
  const { privacyMode } = usePrivacy();

  const [amountDraft, setAmountDraft] = useState("");
  const [tagsOpen, setTagsOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const [submitMode, setSubmitMode] = useState<"close" | "another">("close");

  const amountInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CreateTransaction>({
    defaultValues: {
      ...(initialAccountId === undefined ? {} : { accountId: initialAccountId }),
      type: "expense",
      amountMinor: 0,
      occurredAt: new Date(),
      description: "",
      tags: []
    }
  });

  const type = form.watch("type");
  const amountMinor = form.watch("amountMinor");
  const accountId = form.watch("accountId") ?? "";
  const description = form.watch("description");
  const occurredAt = form.watch("occurredAt");
  const tags = form.watch("tags");

  const activeAccounts = (accounts.data ?? []).filter((account) => !account.isArchived);
  const singleAccountId = activeAccounts.length === 1 ? activeAccounts[0]?.id : undefined;

  useEffect(() => {
    if (
      initialAccountId === undefined &&
      singleAccountId !== undefined &&
      (form.getValues("accountId") ?? "") === ""
    ) {
      form.setValue("accountId", singleAccountId, { shouldValidate: true });
    }
  }, [form, initialAccountId, singleAccountId]);

  const selectedAccount = activeAccounts.find((account) => account.id === accountId);
  const hasBalancePreview =
    selectedAccount !== undefined && typeof selectedAccount.balanceMinor === "number";
  const projectedBalanceMinor = hasBalancePreview
    ? selectedAccount.balanceMinor + (type === "income" ? amountMinor : -amountMinor)
    : undefined;

  const isExpense = type === "expense";
  const hasMathExpression = /[+\-*/()]/.test(amountDraft.trim());
  const today = new Date();
  const yesterday = getYesterdayDate();
  const isTodaySelected = isSameLocalDay(occurredAt, today);
  const isYesterdaySelected = isSameLocalDay(occurredAt, yesterday);

  function updateAmountFromDraft(raw: string): void {
    const cleaned = raw.replace(/[^0-9.\s+\-*/()]/g, "");
    setAmountDraft(cleaned);
    const trimmed = cleaned.trim();
    if (trimmed === "") {
      form.setValue("amountMinor", 0, { shouldValidate: true });
      form.clearErrors("amountMinor");
      return;
    }
    const evaluated = evaluateMathExpression(trimmed);
    try {
      const minor = parseMinor(evaluated);
      form.setValue("amountMinor", minor, { shouldValidate: true });
      if (minor > 0) form.clearErrors("amountMinor");
    } catch {
      // Partial entry (e.g., trailing dot or incomplete math expression)
    }
  }

  function finalizeAmountDraft(): void {
    const trimmed = amountDraft.trim();
    if (trimmed === "") {
      form.setValue("amountMinor", 0, { shouldValidate: true });
      return;
    }
    const evaluated = evaluateMathExpression(trimmed);
    try {
      const minor = parseMinor(evaluated);
      form.setValue("amountMinor", minor, { shouldValidate: true });
      if (evaluated !== trimmed) {
        setAmountDraft(formatMinorInput(minor));
      }
      if (minor > 0) form.clearErrors("amountMinor");
    } catch {
      form.setValue("amountMinor", 0, { shouldValidate: true });
    }
  }

  function addAmountPreset(rupees: number): void {
    const nextMinor = amountMinor + rupees * 100;
    form.setValue("amountMinor", nextMinor, { shouldValidate: true });
    form.clearErrors("amountMinor");
    setAmountDraft(formatMinorInput(nextMinor));
    amountInputRef.current?.focus();
  }

  function clearAmount(): void {
    setAmountDraft("");
    form.setValue("amountMinor", 0, { shouldValidate: true });
    amountInputRef.current?.focus();
  }

  function commitTag(raw: string): void {
    const candidate = parseTagCandidate(raw);
    if (candidate === "") {
      setTagDraft("");
      return;
    }
    const current = form.getValues("tags");
    if (current.length >= MAX_TAGS) {
      setTagDraft("");
      return;
    }
    const duplicate = current.some(
      (existing) => existing.toLowerCase() === candidate.toLowerCase()
    );
    if (!duplicate) {
      form.setValue("tags", [...current, candidate], { shouldValidate: true });
    }
    setTagDraft("");
  }

  function removeTag(tagToRemove: string): void {
    form.setValue(
      "tags",
      form.getValues("tags").filter((tag) => tag !== tagToRemove),
      { shouldValidate: true }
    );
  }

  function handleTagKeyDown(event: ReactKeyboardEvent<HTMLInputElement>): void {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commitTag(tagDraft);
    } else if (event.key === "Backspace" && tagDraft === "" && tags.length > 0) {
      const last = tags.at(-1);
      if (last !== undefined) removeTag(last);
    }
  }

  function switchType(nextType: "expense" | "income"): void {
    form.setValue("type", nextType, { shouldValidate: true });
    const currentCategoryId = form.getValues("categoryId");
    if (currentCategoryId === undefined) return;
    const stillEligible = (categories.data ?? []).some(
      (category) =>
        category.id === currentCategoryId && category.kind === nextType && !category.isArchived
    );
    if (!stillEligible) {
      form.setValue("categoryId", undefined, { shouldValidate: true });
    }
  }

  async function submitEntry(values: CreateTransaction, keepOpen: boolean): Promise<void> {
    const pendingTag = parseTagCandidate(tagDraft);
    const mergedTags =
      pendingTag !== "" &&
      values.tags.length < MAX_TAGS &&
      !values.tags.some((existing) => existing.toLowerCase() === pendingTag.toLowerCase())
        ? [...values.tags, pendingTag]
        : values.tags;

    const parsed = CreateTransactionSchema.safeParse({
      ...values,
      tags: mergedTags
    });

    if (!parsed.success) {
      let firstInvalidField: keyof CreateTransaction | null = null;
      for (const issue of parsed.error.issues) {
        const name = fieldErrorName(issue.path.join("."));
        if (name !== null) {
          if (firstInvalidField === null) firstInvalidField = name;
          form.setError(name, { message: issue.message });
        }
      }
      if (firstInvalidField === "amountMinor") {
        amountInputRef.current?.focus();
      } else if (firstInvalidField === "description") {
        document.getElementById("create-txn-description")?.focus();
      }
      return;
    }

    setSubmitMode(keepOpen ? "another" : "close");
    try {
      await create.mutateAsync({ ...parsed.data, idempotencyKey });
      setIdempotencyKey(generateRequestId());

      if (keepOpen) {
        toast.success("Entry posted — ready for the next one");
        setAmountDraft("");
        setTagDraft("");
        form.reset({
          accountId: parsed.data.accountId,
          type: parsed.data.type,
          amountMinor: 0,
          occurredAt: parsed.data.occurredAt,
          description: "",
          tags: []
        });
        window.requestAnimationFrame(() => {
          amountInputRef.current?.focus();
        });
      } else {
        toast.success("Transaction posted to the ledger");
        onClose();
      }
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        for (const field of error.fields) {
          const name = fieldErrorName(field.path);
          if (name !== null) form.setError(name, { message: field.message });
        }
      } else {
        toast.error(userErrorMessage(error, "Could not post this entry."));
      }
    }
  }

  const canSubmit = amountMinor > 0 && description.trim().length > 0;

  function handleFormKeyDown(event: ReactKeyboardEvent<HTMLFormElement>): void {
    if (
      (event.metaKey || event.ctrlKey) &&
      event.key === "Enter" &&
      !event.nativeEvent.isComposing &&
      canSubmit &&
      !create.isPending
    ) {
      event.preventDefault();
      finalizeAmountDraft();
      void form.handleSubmit((values) => submitEntry(values, false))();
    }
  }

  return (
    <DialogSurface
      labelledBy="create-txn-title"
      describedBy="create-txn-note"
      onClose={onClose}
      variant="drawer"
      floating
      panelClassName="sm:max-w-lg"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-2xs font-bold tracking-[0.24em] text-foreground-muted uppercase">
            Ledger entry
          </p>
          <h2
            id="create-txn-title"
            className="mt-0.5 text-xl font-bold tracking-tight text-foreground"
          >
            New entry
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-xl border border-border bg-surface-muted/70 text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form
        onSubmit={form.handleSubmit((values) => submitEntry(values, false))}
        onKeyDown={handleFormKeyDown}
        className="mt-5 space-y-5"
      >
        {/* Type Polarity Switcher */}
        <div
          role="group"
          aria-label="Transaction type"
          className="relative grid grid-cols-2 rounded-full border border-line bg-surface-muted/75 p-1"
        >
          <div
            className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full border shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none ${
              isExpense
                ? "translate-x-0 border-expense/30 bg-surface-elevated"
                : "translate-x-[calc(100%+4px)] border-income/30 bg-surface-elevated"
            }`}
            aria-hidden="true"
          />
          {(["expense", "income"] as const).map((value) => {
            const active = type === value;
            const Icon = value === "expense" ? ArrowUpRight : ArrowDownLeft;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                className={`relative z-10 flex min-h-11 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active
                    ? value === "expense"
                      ? "text-expense"
                      : "text-income"
                    : "text-foreground-muted hover:text-foreground"
                }`}
                onClick={() => switchType(value)}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {value === "expense" ? "Expense" : "Income"}
              </button>
            );
          })}
        </div>

        {/* Hero Amount Console */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="create-txn-amount"
              className="font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase"
            >
              Amount
            </label>
            {hasMathExpression && amountMinor > 0 ? (
              <span
                aria-live="polite"
                className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-2xs font-semibold tabular-nums text-foreground"
              >
                = {formatMinor(amountMinor)}
              </span>
            ) : (
              <span className="font-mono text-2xs text-foreground-muted/70">
                Supports math (e.g. 250+180)
              </span>
            )}
          </div>

          <div
            className={`rounded-2xl border bg-surface/90 p-3 transition-colors ${
              form.formState.errors.amountMinor !== undefined
                ? "border-expense/60"
                : isExpense
                  ? "border-border focus-within:border-expense/50 focus-within:ring-2 focus-within:ring-expense/15"
                  : "border-border focus-within:border-income/50 focus-within:ring-2 focus-within:ring-income/15"
            }`}
          >
            <div className="flex items-center gap-2 px-1">
              <span
                aria-hidden="true"
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-lg font-bold ${
                  isExpense ? "bg-expense/10 text-expense" : "bg-income/10 text-income"
                }`}
              >
                {isExpense ? "−" : "+"}
              </span>
              <span
                aria-hidden="true"
                className="font-mono text-xl font-semibold text-foreground-muted"
              >
                ₹
              </span>
              <input
                ref={amountInputRef}
                id="create-txn-amount"
                name="amount"
                data-autofocus="true"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="next"
                value={amountDraft}
                aria-invalid={form.formState.errors.amountMinor !== undefined ? true : undefined}
                aria-describedby={
                  form.formState.errors.amountMinor !== undefined
                    ? "create-txn-amount-error"
                    : undefined
                }
                onChange={(event) => updateAmountFromDraft(event.target.value)}
                onBlur={finalizeAmountDraft}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.nativeEvent.isComposing &&
                    hasMathExpression
                  ) {
                    event.preventDefault();
                    finalizeAmountDraft();
                  }
                }}
                placeholder="0.00"
                inputMode="decimal"
                className="w-full min-w-0 bg-transparent py-1.5 font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums placeholder:text-foreground-muted/35 focus:outline-none"
              />
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 border-t border-line pt-2.5">
              {QUICK_AMOUNT_PRESETS.map((preset) => (
                <button
                  key={preset.rupees}
                  type="button"
                  onClick={() => addAmountPreset(preset.rupees)}
                  className="min-h-9 flex-1 rounded-lg border border-border/70 bg-surface-muted/65 px-2 py-1 font-mono text-xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-accent-glow hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {preset.label}
                </button>
              ))}
              {amountDraft !== "" ? (
                <button
                  type="button"
                  onClick={clearAmount}
                  aria-label="Clear amount"
                  className="grid min-h-9 w-9 shrink-0 place-items-center rounded-lg border border-border/60 bg-surface-muted/40 text-foreground-muted transition-colors hover:border-expense/40 hover:text-expense focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {form.formState.errors.amountMinor?.message === undefined ? null : (
            <span
              id="create-txn-amount-error"
              role="alert"
              aria-live="polite"
              className="self-start rounded-lg border border-expense/25 bg-expense/10 px-2.5 py-0.5 font-mono text-2xs text-expense"
            >
              {form.formState.errors.amountMinor.message}
            </span>
          )}
        </div>

        {/* Description */}
        <div className="flex flex-col">
          <Input
            id="create-txn-description"
            label="Description"
            placeholder="e.g. Dinner at Toit, Metro card top-up…"
            autoComplete="off"
            enterKeyHint="next"
            maxLength={500}
            {...(form.formState.errors.description?.message === undefined
              ? {}
              : { error: form.formState.errors.description.message })}
            {...form.register("description")}
          />
        </div>

        {/* Account + Live Balance Preview */}
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase">
            Account
          </span>
          <Select
            aria-label="Account"
            name="accountId"
            options={[
              { value: "", label: "Choose account" },
              ...activeAccounts.map((account) => ({ value: account.id, label: account.name }))
            ]}
            placeholder="Choose account"
            value={accountId}
            onChange={(val) => {
              form.setValue("accountId", val, { shouldValidate: true });
              if (val !== "") form.clearErrors("accountId");
            }}
          />

          {hasBalancePreview ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/45 px-3 py-2 text-xs">
              <span className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
                {ACCOUNT_TYPE_LABELS[selectedAccount.type]}
              </span>
              <span className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-foreground-muted">
                <span>
                  {privacyMode ? "••••" : formatSignedMinor(selectedAccount.balanceMinor)}
                </span>
                {amountMinor > 0 && projectedBalanceMinor !== undefined ? (
                  <>
                    <span aria-hidden="true" className="text-foreground-muted/50">
                      →
                    </span>
                    <span
                      className={`font-semibold ${
                        !isExpense
                          ? "text-income"
                          : selectedAccount.type !== "credit_card" && projectedBalanceMinor < 0
                            ? "text-warning"
                            : "text-foreground"
                      }`}
                    >
                      {privacyMode ? "••••" : formatSignedMinor(projectedBalanceMinor)}
                    </span>
                  </>
                ) : null}
              </span>
            </div>
          ) : null}

          {form.formState.errors.accountId?.message === undefined ? null : (
            <span
              role="alert"
              aria-live="polite"
              className="self-start rounded-lg border border-expense/25 bg-expense/10 px-2.5 py-0.5 font-mono text-2xs text-expense"
            >
              {form.formState.errors.accountId.message}
            </span>
          )}
        </div>

        {/* Category */}
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase">
            Category
          </span>
          <CategoryPicker
            categories={categories.data ?? []}
            type={type}
            value={form.watch("categoryId")}
            onChange={(categoryId) =>
              form.setValue("categoryId", categoryId, { shouldValidate: true })
            }
            description={description}
            occurredAt={occurredAt}
            allowUncategorized
            label="Category"
          />
        </div>

        {/* Date & Time with Quick Presets */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase">
              Date &amp; time
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => form.setValue("occurredAt", new Date(), { shouldValidate: true })}
                className={`rounded-md border px-2 py-0.5 font-mono text-2xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isTodaySelected
                    ? "border-accent/40 bg-accent-glow text-accent"
                    : "border-border bg-surface-muted/50 text-foreground-muted hover:text-foreground"
                }`}
              >
                Now
              </button>
              <button
                type="button"
                onClick={() =>
                  form.setValue("occurredAt", getYesterdayDate(), { shouldValidate: true })
                }
                className={`rounded-md border px-2 py-0.5 font-mono text-2xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isYesterdaySelected
                    ? "border-accent/40 bg-accent-glow text-accent"
                    : "border-border bg-surface-muted/50 text-foreground-muted hover:text-foreground"
                }`}
              >
                Yesterday
              </button>
            </div>
          </div>
          <DatePicker
            name="occurredAt"
            aria-label="Date & time"
            placeholder="Date & time"
            includeTime
            value={toDatetimeLocalValue(occurredAt)}
            onChange={(val) =>
              form.setValue("occurredAt", val ? new Date(val) : new Date(), {
                shouldValidate: true
              })
            }
          />
        </div>

        {/* Optional Tags */}
        <div className="flex flex-col gap-2">
          {!tagsOpen && tags.length === 0 ? (
            <button
              type="button"
              aria-expanded={false}
              onClick={() => setTagsOpen(true)}
              className="inline-flex min-h-9 self-start items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-1.5 font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase transition-colors hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              Add tags
            </button>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="create-txn-tags"
                className="font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase"
              >
                Tags (optional)
              </label>
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-muted px-2.5 py-0.5 font-mono text-2xs font-semibold text-foreground"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      aria-label={`Remove tag ${tag}`}
                      className="rounded-full p-0.5 text-foreground-muted transition-colors hover:text-expense focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <input
                  id="create-txn-tags"
                  type="text"
                  value={tagDraft}
                  onChange={(event) => setTagDraft(event.target.value)}
                  onKeyDown={handleTagKeyDown}
                  onBlur={() => commitTag(tagDraft)}
                  placeholder={tags.length === 0 ? "commute, dinner… (Enter)" : "Add tag…"}
                  autoComplete="off"
                  enterKeyHint="done"
                  maxLength={MAX_TAG_LENGTH}
                  className="min-w-28 flex-1 bg-transparent py-1 text-base text-foreground placeholder:text-foreground-muted/50 focus:outline-none sm:text-sm"
                />
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="safe-area-bottom sticky bottom-0 -mx-5 space-y-2.5 rounded-b-[28px] border-t border-border bg-surface-elevated/95 px-5 pt-3.5 pb-4 backdrop-blur sm:-bottom-7 sm:-mx-7 sm:-mb-7 sm:px-7 sm:pb-6">
          <p
            id="create-txn-note"
            className="flex items-center justify-between gap-2 text-2xs text-foreground-muted"
          >
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3 w-3 shrink-0 text-foreground-muted/70" aria-hidden="true" />
              Permanent once posted · corrections happen by reversal.
            </span>
            <kbd className="hidden rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-2xs text-foreground-muted sm:inline-block">
              ⌘↵
            </kbd>
          </p>

          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!canSubmit || create.isPending}
              onClick={() => {
                finalizeAmountDraft();
                void form.handleSubmit((values) => submitEntry(values, true))();
              }}
              aria-label="Post and add another"
              title="Post and add another"
              className="inline-flex shrink-0 items-center gap-1 px-3"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Another</span>
            </Button>
            <Button
              className="flex-1"
              type="submit"
              isLoading={create.isPending && submitMode === "close"}
              disabled={!canSubmit || create.isPending}
            >
              {create.isPending && submitMode === "close" ? "Posting…" : "Post entry"}
            </Button>
          </div>
        </div>
      </form>
    </DialogSurface>
  );
}
