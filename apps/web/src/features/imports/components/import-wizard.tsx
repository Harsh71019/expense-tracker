"use client";

import type {
  ColumnMapping,
  ImportBatch,
  ImportsOverview,
  StatementReconciliationInput
} from "@treasury-ops/shared";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "@/lib/toast";

import { BorderGlow, CountUp, SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useAccounts } from "@/features/accounts";
import { useCategories } from "@/features/categories";

import { useCommitBatch } from "../hooks/use-commit-batch";
import { useDeleteBatch } from "../hooks/use-delete-batch";
import { useImportBatches } from "../hooks/use-import-batches";
import { useImportsOverview } from "../hooks/use-imports-overview";
import { useRevertBatch } from "../hooks/use-revert-batch";
import { useUploadImport } from "../hooks/use-upload-import";
import { CommitConfirmDialog } from "./commit-confirm-dialog";
import { DeleteConfirmDialog } from "./delete-confirm-dialog";
import { ImportList } from "./import-list";
import { ImportStepper } from "./import-stepper";
import { MapStep } from "./map-step";
import { ReviewStep } from "./review-step";
import { RevertConfirmDialog } from "./revert-confirm-dialog";
import { UploadStep } from "./upload-step";

type WizardStep = 0 | 1 | 2;

const DEFAULT_STATEMENT_PERIOD = currentISTMonthRange();

export function ImportWizard({
  initialBatches,
  initialOverview
}: Readonly<{
  initialBatches: ImportBatch[];
  initialOverview?: ImportsOverview | null | undefined;
}>): ReactNode {
  const overviewQuery = useImportsOverview(initialOverview);
  const batchesQuery = useImportBatches(initialBatches);
  const accounts = useAccounts();
  const categories = useCategories();
  const upload = useUploadImport();
  const commit = useCommitBatch();
  const revert = useRevertBatch();
  const deleteBatch = useDeleteBatch();

  const [view, setView] = useState<"list" | "wizard">("list");
  const [step, setStep] = useState<WizardStep>(0);
  const [accountId, setAccountId] = useState("");
  const [file, setFile] = useState<File>();
  const [periodFrom, setPeriodFrom] = useState(DEFAULT_STATEMENT_PERIOD.from);
  const [periodThrough, setPeriodThrough] = useState(DEFAULT_STATEMENT_PERIOD.through);
  const [mapping, setMapping] = useState<ColumnMapping>();
  const [mappingError, setMappingError] = useState<string>();
  const [currentBatch, setCurrentBatch] = useState<ImportBatch>();
  const [includedCount, setIncludedCount] = useState(0);
  const [reconciliationReady, setReconciliationReady] = useState(false);
  const [commitOpen, setCommitOpen] = useState(false);
  const [revertTarget, setRevertTarget] = useState<ImportBatch>();
  const [deleteTarget, setDeleteTarget] = useState<ImportBatch>();

  const overview = overviewQuery.data ?? initialOverview ?? undefined;
  const batches = overview?.batches ?? batchesQuery.data ?? initialBatches;
  const summary = overview?.summary ?? {
    totalBatches: batches.length,
    committedBatches: batches.filter((b) => b.status === "committed").length,
    revertedBatches: batches.filter((b) => b.status === "reverted").length,
    failedBatches: batches.filter((b) => b.status === "failed").length,
    totalRowsImported: batches.reduce((s, b) => s + b.stats.committed, 0),
    totalRowsSkipped: batches.reduce((s, b) => s + b.stats.duplicates, 0)
  };
  const accountItems = accounts.data ?? [];
  const categoryItems = categories.data ?? [];
  const accountName = accountItems.find((account) => account.id === accountId)?.name ?? "";

  function startWizard(): void {
    setView("wizard");
    setStep(0);
    setAccountId("");
    setFile(undefined);
    setPeriodFrom(DEFAULT_STATEMENT_PERIOD.from);
    setPeriodThrough(DEFAULT_STATEMENT_PERIOD.through);
    setMapping(undefined);
    setMappingError(undefined);
    setCurrentBatch(undefined);
    setIncludedCount(0);
    setReconciliationReady(false);
  }

  function resumeBatch(batch: ImportBatch): void {
    setView("wizard");
    setStep(2);
    setAccountId(batch.accountId);
    setPeriodFrom(batch.reconciliation?.periodFrom ?? "");
    setPeriodThrough(batch.reconciliation?.periodThrough ?? "");
    setCurrentBatch(batch);
    setReconciliationReady(batch.reconciliation === undefined);
  }

  function back(): void {
    if (step === 0) {
      setView("list");
      return;
    }
    if (step === 1) {
      setStep(0);
      return;
    }
    setView("list");
  }

  async function next(): Promise<void> {
    if (step === 0) {
      if (accountId === "" || file === undefined) return;
      setStep(1);
      return;
    }
    if (
      mapping === undefined ||
      mapping.balance === undefined ||
      file === undefined ||
      periodFrom === "" ||
      periodThrough === ""
    )
      return;
    const reconciliation: StatementReconciliationInput = {
      periodFrom,
      periodThrough,
      balanceColumn: mapping.balance,
      ...(mapping.reference === undefined ? {} : { referenceColumn: mapping.reference })
    };
    try {
      const batch = await upload.mutateAsync({ file, accountId, mapping, reconciliation });
      setCurrentBatch(batch);
      if (batch.status === "staged") {
        setStep(2);
        toast.success("Statement staged for review");
      } else {
        setView("list");
        toast.success("Statement queued for parsing");
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Could not upload this statement");
    }
  }

  async function doCommit(): Promise<void> {
    if (currentBatch === undefined) return;
    try {
      const batch = await commit.mutateAsync(currentBatch.id);
      setCommitOpen(false);
      setView("list");
      toast.success(
        batch.status === "committed" ? "Import committed to the ledger" : "Import queued to commit"
      );
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Could not commit this import");
    }
  }

  async function doRevert(): Promise<void> {
    if (revertTarget === undefined) return;
    try {
      const batch = await revert.mutateAsync(revertTarget.id);
      setRevertTarget(undefined);
      toast.success(batch.status === "reverted" ? "Import reversed" : "Import queued to revert");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Could not revert this import");
    }
  }

  async function doDelete(): Promise<void> {
    if (deleteTarget === undefined) return;
    try {
      await deleteBatch.mutateAsync(deleteTarget.id);
      setDeleteTarget(undefined);
      toast.success("Import deleted");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Could not delete this import");
    }
  }

  const canLeaveUpload =
    accountId !== "" &&
    file !== undefined &&
    periodFrom !== "" &&
    periodThrough !== "" &&
    periodFrom <= periodThrough;
  const canLeaveMap = mapping !== undefined && mapping.balance !== undefined;
  const nextEnabled = step === 0 ? canLeaveUpload : canLeaveMap;
  const backLabel = step === 0 ? "Cancel" : step === 1 ? "Back" : "Save & exit";

  return (
    <section className="space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Tools / Imports
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {view === "wizard" ? "New import" : "Imports"}
            </h1>
          </div>

          {view === "list" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/portfolio-import"
                className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface-muted/45 px-3.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
              >
                Import CAS PDF Statement
              </Link>
              <Button type="button" className="rounded-full" onClick={startWizard}>
                + New import
              </Button>
            </div>
          ) : null}
        </div>
      </BorderGlow>

      {view === "list" ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <SpotlightCard spotlightColor="var(--color-accent)" className="p-4">
              <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
                Total Batches
              </p>
              <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
                <CountUp value={summary.totalBatches} />
              </p>
            </SpotlightCard>
            <SpotlightCard spotlightColor="var(--color-income)" className="p-4">
              <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
                Committed
              </p>
              <p className="tnum mt-1.5 font-mono text-2xl font-bold text-income">
                <CountUp value={summary.committedBatches} />
              </p>
            </SpotlightCard>
            <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-4">
              <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
                Rows Imported
              </p>
              <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
                <CountUp value={summary.totalRowsImported} />
              </p>
            </SpotlightCard>
            <SpotlightCard spotlightColor="var(--color-warning)" className="p-4">
              <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
                Deduped / Skipped
              </p>
              <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
                <CountUp value={summary.totalRowsSkipped} />
              </p>
            </SpotlightCard>
          </div>

          <ImportList
            batches={batches}
            accounts={accountItems}
            onResume={resumeBatch}
            onRevert={setRevertTarget}
            onDelete={setDeleteTarget}
          />
          {batchesQuery.isError ? (
            <p className="mt-3 text-sm text-expense">Could not refresh imports.</p>
          ) : null}
        </div>
      ) : (
        <div className="mt-6">
          <ImportStepper step={step} />

          {step === 0 ? (
            <UploadStep
              accounts={accountItems}
              accountId={accountId}
              onAccountChange={setAccountId}
              file={file}
              onFileChange={setFile}
              periodFrom={periodFrom}
              periodThrough={periodThrough}
              onPeriodChange={(from, through) => {
                setPeriodFrom(from);
                setPeriodThrough(through);
              }}
            />
          ) : null}

          {step === 1 ? (
            <MapStep
              accountId={accountId}
              accountName={accountName}
              onChange={(nextMapping, nextError) => {
                setMapping(nextMapping);
                setMappingError(
                  nextError ??
                    (nextMapping?.balance === undefined
                      ? "Choose the running or closing balance column to reconcile this statement."
                      : undefined)
                );
              }}
            />
          ) : null}

          {step === 2 && currentBatch !== undefined ? (
            <ReviewStep
              batchId={currentBatch.id}
              categories={categoryItems}
              onCountsChange={setIncludedCount}
              reconciliationEnabled={currentBatch.reconciliation !== undefined}
              onReconciliationReady={setReconciliationReady}
            />
          ) : null}

          {mappingError === undefined || step !== 1 ? null : (
            <p className="mt-3 text-sm text-expense">{mappingError}</p>
          )}

          <div className="mt-5.5 flex items-center gap-3">
            <button
              type="button"
              onClick={back}
              className="rounded-xl border border-line bg-surface-muted/60 px-4.5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-line-strong hover:bg-surface-muted"
            >
              {backLabel}
            </button>
            <div className="flex-1" />
            {step < 2 ? (
              <Button
                type="button"
                disabled={!nextEnabled || upload.isPending}
                onClick={() => void next()}
              >
                {upload.isPending ? "Uploading…" : step === 0 ? "Map columns →" : "Review rows →"}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={!reconciliationReady}
                onClick={() => setCommitOpen(true)}
              >
                Commit {includedCount} transactions
              </Button>
            )}
          </div>
        </div>
      )}

      {commitOpen ? (
        <CommitConfirmDialog
          includedCount={includedCount}
          isPending={commit.isPending}
          onCancel={() => setCommitOpen(false)}
          onConfirm={() => void doCommit()}
        />
      ) : null}

      {revertTarget === undefined ? null : (
        <RevertConfirmDialog
          batch={revertTarget}
          isPending={revert.isPending}
          onCancel={() => setRevertTarget(undefined)}
          onConfirm={() => void doRevert()}
        />
      )}

      {deleteTarget === undefined ? null : (
        <DeleteConfirmDialog
          batch={deleteTarget}
          isPending={deleteBatch.isPending}
          onCancel={() => setDeleteTarget(undefined)}
          onConfirm={() => void doDelete()}
        />
      )}
    </section>
  );
}

function currentISTMonthRange(): Readonly<{ from: string; through: string }> {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit"
  }).formatToParts(new Date());
  const yearPart = parts.find((part) => part.type === "year")?.value;
  const monthPart = parts.find((part) => part.type === "month")?.value;
  if (yearPart === undefined || monthPart === undefined) {
    throw new Error("Could not determine the current India calendar month.");
  }
  const month = `${yearPart}-${monthPart}`;
  const finalDay = new Date(Date.UTC(Number(yearPart), Number(monthPart), 0)).getUTCDate();
  return {
    from: `${month}-01`,
    through: `${month}-${String(finalDay).padStart(2, "0")}`
  };
}
