"use client";

import { MAX_IMPORT_FILE_SIZE_BYTES, type Account } from "@treasury-ops/shared";
import { useState } from "react";
import type { ChangeEvent, DragEvent, ReactNode } from "react";

import { Select, type SelectOption } from "@/components/ui";

type FileError = Readonly<{ title: string; body: string }>;

function formatSize(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(0)} KB`;
}

function validate(file: File): FileError | undefined {
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return {
      title: "Wrong file type",
      body: "Only .csv statement exports are supported. Export your statement as CSV and try again."
    };
  }
  if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
    return {
      title: "File too large",
      body: "That file is over the 5 MB limit. Split the statement into smaller date ranges and import each."
    };
  }
  return undefined;
}

type UploadStepProps = Readonly<{
  accounts: readonly Account[];
  accountId: string;
  onAccountChange: (accountId: string) => void;
  file: File | undefined;
  onFileChange: (file: File | undefined) => void;
  periodFrom?: string;
  periodThrough?: string;
  onPeriodChange?: (from: string, through: string) => void;
}>;

export function UploadStep({
  accounts,
  accountId,
  onAccountChange,
  file,
  onFileChange,
  periodFrom = "",
  periodThrough = "",
  onPeriodChange = () => undefined
}: UploadStepProps): ReactNode {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<FileError>();

  function pick(picked: File | undefined): void {
    if (picked === undefined) return;
    const fileError = validate(picked);
    if (fileError !== undefined) {
      setError(fileError);
      onFileChange(undefined);
      return;
    }
    setError(undefined);
    onFileChange(picked);
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>): void {
    pick(event.target.files?.[0]);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    setIsDragging(false);
    pick(event.dataTransfer.files[0]);
  }

  const accountOptions: readonly SelectOption[] = [
    { value: "", label: "Select an account" },
    ...accounts.map((account) => ({
      value: account.id,
      label: account.name
    }))
  ];

  function selectMonth(month: string): void {
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    const [yearPart, monthPart] = month.split("-");
    const year = Number(yearPart);
    const monthNumber = Number(monthPart);
    if (!Number.isSafeInteger(year) || !Number.isSafeInteger(monthNumber)) return;
    const finalDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    onPeriodChange(`${month}-01`, `${month}-${String(finalDay).padStart(2, "0")}`);
  }

  return (
    <div className="mt-5.5 animate-fade-in glass-card rounded-3xl p-5 sm:p-6.5">
      <div className="mt-0 mb-2 block text-xs font-semibold text-foreground">
        Which account is this statement for?
      </div>
      <Select
        id="import-account"
        aria-label="Which account is this statement for?"
        name="accountId"
        options={accountOptions}
        value={accountId}
        placeholder="Select an account"
        onChange={onAccountChange}
      />

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="statement-month"
            className="mb-2 block text-xs font-semibold text-foreground"
          >
            Whole month shortcut
          </label>
          <input
            id="statement-month"
            type="month"
            onChange={(event) => selectMonth(event.target.value)}
            className="tnum min-h-11 w-full rounded-xl border border-line bg-surface-muted/45 px-3.5 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="statement-from"
            className="mb-2 block text-xs font-semibold text-foreground"
          >
            Statement starts
          </label>
          <input
            id="statement-from"
            type="date"
            value={periodFrom}
            onChange={(event) => onPeriodChange(event.target.value, periodThrough)}
            className="tnum min-h-11 w-full rounded-xl border border-line bg-surface-muted/45 px-3.5 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="statement-through"
            className="mb-2 block text-xs font-semibold text-foreground"
          >
            Statement ends
          </label>
          <input
            id="statement-through"
            type="date"
            min={periodFrom}
            value={periodThrough}
            onChange={(event) => onPeriodChange(periodFrom, event.target.value)}
            className="tnum min-h-11 w-full rounded-xl border border-line bg-surface-muted/45 px-3.5 py-2.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
          />
        </div>
      </div>
      <p className="mt-2 text-xs text-foreground-muted">
        Partial and multi-month statements are supported. Pick the exact first and last date covered
        by this file.
      </p>

      <label
        htmlFor="import-file"
        className="mt-5 mb-2 block text-xs font-semibold text-foreground"
      >
        Statement file
      </label>
      <label
        htmlFor="import-file"
        className={`flex cursor-pointer flex-col items-center rounded-2xl border-[1.5px] border-dashed p-6 text-center transition-colors focus-within:ring-2 focus-within:ring-accent sm:p-10 ${
          isDragging ? "border-accent bg-accent-glow" : "border-line-strong bg-surface-muted/45"
        }`}
        onDragEnter={() => setIsDragging(true)}
        onDragLeave={() => setIsDragging(false)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
      >
        <input
          id="import-file"
          name="statementFile"
          type="file"
          accept=".csv"
          onChange={onInputChange}
          className="sr-only"
        />
        <span className="mb-2.5 text-3xl text-accent" aria-hidden="true">
          ↥
        </span>
        <span className="mb-1.5 text-[15px] font-semibold text-foreground">
          Drop a .csv file or click to browse
        </span>
        <span className="font-mono text-[12.5px] text-foreground-muted">
          CSV only · up to 5 MB · max 50,000 rows
        </span>
      </label>

      {file === undefined ? null : (
        <div className="mt-4.5 flex items-center gap-3.5 rounded-2xl border border-line bg-surface-muted/45 px-4 py-3.5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-accent-glow font-mono text-2xs font-bold text-accent">
            CSV
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-foreground">{file.name}</div>
            <div className="tnum mt-0.5 font-mono text-xs text-foreground-muted">
              {formatSize(file.size)} · ready to map
            </div>
          </div>
          <button
            type="button"
            onClick={() => onFileChange(undefined)}
            aria-label="Remove file"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-surface-elevated/80 text-sm text-foreground-muted hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            ✕
          </button>
        </div>
      )}

      {error === undefined ? null : (
        <div
          role="alert"
          className="mt-4.5 flex gap-3 rounded-xl border border-expense/30 bg-expense/10 px-4.5 py-3.5"
        >
          <span className="shrink-0 text-[17px] text-expense" aria-hidden="true">
            ⚠
          </span>
          <div>
            <div className="mb-0.5 text-sm font-semibold text-expense">{error.title}</div>
            <div className="text-[13px] leading-relaxed text-foreground-muted">{error.body}</div>
          </div>
        </div>
      )}
    </div>
  );
}
