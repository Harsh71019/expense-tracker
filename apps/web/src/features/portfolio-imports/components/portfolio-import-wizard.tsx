"use client";

import {
  formatMicroUnits,
  formatMinor,
  formatPricePerUnit,
  MAX_PORTFOLIO_IMPORT_FILE_SIZE_BYTES,
  type Asset,
  type PortfolioImportBatch,
  type PortfolioImportRow,
  type PortfolioImportRowAction
} from "@treasury-ops/shared";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  Trash2,
  Upload
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ChangeEvent, DragEvent, ReactNode } from "react";

import {
  AnimatedList,
  AnimatedListItem,
  BorderGlow,
  CountUp,
  SpotlightCard
} from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogSurface } from "@/components/ui/dialog";
import { toast } from "@/lib/toast";

import {
  useCommitPortfolioImportBatch,
  useDeletePortfolioImportBatch,
  usePortfolioImportBatch,
  usePortfolioImportBatches,
  usePortfolioImportRows,
  useRevertPortfolioImportBatch,
  useUpdatePortfolioImportRow,
  useUploadPortfolioImport
} from "../hooks/use-portfolio-imports";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

type WizardProps = Readonly<{
  userAssets: readonly Asset[];
}>;

export function PortfolioImportWizard({ userAssets }: WizardProps): ReactNode {
  const [activeBatchId, setActiveBatchId] = useState<string>();
  const [file, setFile] = useState<File>();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PortfolioImportBatch>();

  const batchesQuery = usePortfolioImportBatches();
  const activeBatchQuery = usePortfolioImportBatch(activeBatchId);
  const rowsQuery = usePortfolioImportRows(activeBatchId);

  const uploadMutation = useUploadPortfolioImport();
  const updateRowMutation = useUpdatePortfolioImportRow();
  const commitMutation = useCommitPortfolioImportBatch();
  const deleteMutation = useDeletePortfolioImportBatch();
  const revertMutation = useRevertPortfolioImportBatch();

  const activeBatch = activeBatchQuery.data;
  const rows = rowsQuery.data?.items ?? [];

  async function handleUpload(): Promise<void> {
    if (file === undefined) {
      toast.error("Please select a CAS PDF statement");
      return;
    }
    try {
      const batch = await uploadMutation.mutateAsync({
        file,
        metadata: {
          password: password.trim() !== "" ? password.trim() : undefined,
          source: "kfintech_cams"
        }
      });
      setActiveBatchId(batch.id);
      setPassword("");
      toast.success("Statement uploaded. Processing statement...");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to upload statement";
      toast.error(message);
    }
  }

  async function handleCommit(): Promise<void> {
    if (activeBatchId === undefined) return;
    try {
      await commitMutation.mutateAsync(activeBatchId);
      toast.success("Portfolio import committed successfully!");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to commit import";
      toast.error(message);
    }
  }

  async function handleRevert(batchId: string): Promise<void> {
    try {
      await revertMutation.mutateAsync(batchId);
      toast.success("Portfolio import reverted via compensating entries.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to revert import";
      toast.error(message);
    }
  }

  async function handleDelete(): Promise<void> {
    if (deleteTarget === undefined) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      if (activeBatchId === deleteTarget.id) setActiveBatchId(undefined);
      setDeleteTarget(undefined);
      toast.success("Statement deleted. You can upload it again now.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete statement";
      toast.error(message);
    }
  }

  function handleFileDrop(e: DragEvent<HTMLLabelElement>): void {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped !== undefined) {
      if (!dropped.name.toLowerCase().endsWith(".pdf")) {
        toast.error("Only PDF CAS statements are supported");
        return;
      }
      if (dropped.size > MAX_PORTFOLIO_IMPORT_FILE_SIZE_BYTES) {
        toast.error("Statement exceeds 5 MB limit");
        return;
      }
      setFile(dropped);
    }
  }

  const assetOptions = [
    { value: "", label: "Create new asset" },
    ...userAssets.map((a) => ({ value: a.id, label: a.name }))
  ];

  const batchesList = batchesQuery.data ?? [];

  return (
    <section className="space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-col items-start gap-2.5">
            <Link
              href="/assets"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Assets
            </Link>
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
                Wealth / CAS import
              </p>
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                CAS Portfolio Import
              </h1>
            </div>
          </div>

          {activeBatchId !== undefined ? (
            <Button
              type="button"
              variant="secondary"
              className="rounded-full"
              onClick={() => {
                setActiveBatchId(undefined);
                setFile(undefined);
              }}
            >
              + Upload New Statement
            </Button>
          ) : null}
        </div>
      </BorderGlow>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <SpotlightCard spotlightColor="var(--color-accent)" className="p-4">
          <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            Tracked Assets
          </p>
          <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
            <CountUp value={userAssets.length} />
          </p>
        </SpotlightCard>
        <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-4">
          <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            CAS Batches
          </p>
          <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
            <CountUp value={batchesList.length} />
          </p>
        </SpotlightCard>
        <SpotlightCard spotlightColor="var(--color-income)" className="p-4">
          <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            Committed Folios
          </p>
          <p className="tnum mt-1.5 font-mono text-2xl font-bold text-income">
            <CountUp value={batchesList.filter((b) => b.status === "completed").length} />
          </p>
        </SpotlightCard>
        <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-4">
          <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            Active Batch Rows
          </p>
          <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
            <CountUp value={rows.length} />
          </p>
        </SpotlightCard>
      </div>

      {activeBatchId === undefined ? (
        <SpotlightCard
          spotlightColor="var(--color-accent)"
          spotlightSize={480}
          className="space-y-5 p-6"
        >
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleFileDrop}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? "border-accent bg-accent/5"
                : file !== undefined
                  ? "border-income/50 bg-income/5"
                  : "border-line-strong bg-surface-muted/35 hover:border-accent/40 hover:bg-surface-muted/55"
            }`}
          >
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const picked = e.target.files?.[0];
                if (picked !== undefined) {
                  if (picked.size > MAX_PORTFOLIO_IMPORT_FILE_SIZE_BYTES) {
                    toast.error("Statement exceeds 5 MB limit");
                    return;
                  }
                  setFile(picked);
                }
              }}
            />
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface-muted/65 text-foreground-muted">
              {file !== undefined ? (
                <FileText className="h-6 w-6 text-income" />
              ) : (
                <Upload className="h-6 w-6" />
              )}
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">
              {file !== undefined ? file.name : "Drop your CAS PDF statement here, or browse"}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              Supports CAMS / KFintech monthly and detailed Consolidated Account Statements (Max 5
              MB)
            </p>
          </label>

          <div className="grid max-w-md gap-2">
            <label className="flex items-center justify-between text-xs font-semibold text-foreground">
              <span>PDF Password (if protected)</span>
              <span className="font-normal text-foreground-muted">Usually your PAN or DOB</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="e.g. ABCDE1234F or DDMMYYYY"
                className="min-h-11 w-full rounded-xl border border-line bg-surface-muted/45 px-3.5 py-2 pr-12 text-base text-foreground placeholder:text-foreground-muted/50 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide PDF password" : "Show PDF password"}
                className="absolute top-1/2 right-1 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-foreground-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-foreground-muted">
              <Lock className="h-3 w-3" /> Password is used only to decrypt in memory and is never
              logged or stored.
            </p>
          </div>

          <div className="pt-2">
            <Button
              type="button"
              disabled={file === undefined || uploadMutation.isPending}
              onClick={handleUpload}
              className="w-full sm:w-auto"
            >
              {uploadMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading &amp; Encrypting...
                </>
              ) : (
                "Parse & Review Statement"
              )}
            </Button>
          </div>
        </SpotlightCard>
      ) : (
        <div className="space-y-5">
          {/* Active Batch Banner */}
          <SpotlightCard
            spotlightColor="var(--color-chart-1)"
            spotlightSize={480}
            className="space-y-3 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground">
                    Statement: {activeBatch?.filename ?? "Processing..."}
                  </h2>
                  {activeBatch && <BatchStatusBadge status={activeBatch.status} />}
                </div>
                {activeBatch?.statementAsOf && (
                  <p className="mt-0.5 text-xs text-foreground-muted">
                    As of: {dateFormatter.format(new Date(activeBatch.statementAsOf))}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {(activeBatch?.status === "ready" || activeBatch?.status === "needs_review") && (
                  <Button type="button" disabled={commitMutation.isPending} onClick={handleCommit}>
                    {commitMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Committing...
                      </>
                    ) : (
                      `Commit ${activeBatch.includedCount} Rows to Portfolio`
                    )}
                  </Button>
                )}
                {activeBatch?.status === "completed" && (
                  <Button
                    type="button"
                    variant="danger"
                    disabled={revertMutation.isPending}
                    onClick={() => handleRevert(activeBatch.id)}
                  >
                    {revertMutation.isPending ? "Reverting..." : "Revert Import"}
                  </Button>
                )}
                {activeBatch !== undefined && isDiscardableStatus(activeBatch.status) && (
                  <Button
                    type="button"
                    variant="danger"
                    disabled={deleteMutation.isPending}
                    onClick={() => setDeleteTarget(activeBatch)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" /> Delete Import
                  </Button>
                )}
              </div>
            </div>

            {(activeBatch?.status === "queued" || activeBatch?.status === "parsing") && (
              <div className="flex items-center gap-2 py-4 text-sm text-foreground-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent" />
                <span>Reading PDF text stream and matching fund schemes with AMFI catalog...</span>
              </div>
            )}

            {activeBatch?.status === "failed" && (
              <div className="flex items-start gap-2 rounded-2xl border border-expense/30 bg-expense/10 p-3.5 text-xs text-expense">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Statement parsing failed</p>
                  <p className="mt-0.5">
                    {activeBatch.failureCode === "cas_password_invalid"
                      ? "Password incorrect. Please check your PAN/DOB and try uploading again."
                      : activeBatch.failureCode === "unsupported_scanned_statement"
                        ? "Scanned or image-only PDFs are not supported. Please upload an original text statement."
                        : `Error: ${activeBatch.failureCode ?? "Unknown error"}`}
                  </p>
                </div>
              </div>
            )}
          </SpotlightCard>

          {/* Staged Rows Review Table */}
          {rows.length > 0 && (
            <SpotlightCard
              spotlightColor="var(--color-chart-4)"
              spotlightSize={520}
              hoverable={false}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-line p-4 sm:px-6">
                <h3 className="text-sm font-semibold text-foreground">
                  Parsed Holdings &amp; Transactions ({rows.length})
                </h3>
                <span className="text-xs text-foreground-muted">
                  Review matched assets and actions before committing
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-surface-muted/45 font-mono text-2xs font-medium tracking-wider text-foreground-muted uppercase">
                    <tr>
                      <th className="w-10 p-3 text-center">Inc</th>
                      <th className="p-3">Scheme &amp; Folio</th>
                      <th className="p-3">ISIN / Code</th>
                      <th className="p-3 text-right">Units</th>
                      <th className="p-3 text-right">NAV (₹)</th>
                      <th className="p-3 text-right">Amount</th>
                      <th className="p-3">Match Status</th>
                      <th className="p-3">Target Asset</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                      <RowItem
                        key={row.id}
                        row={row}
                        assetOptions={assetOptions}
                        onUpdate={(update) => {
                          if (activeBatchId !== undefined) {
                            void updateRowMutation.mutateAsync({
                              batchId: activeBatchId,
                              rowId: row.id,
                              update
                            });
                          }
                        }}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </SpotlightCard>
          )}
        </div>
      )}

      {/* Past Batches History */}
      {batchesQuery.data !== undefined && batchesQuery.data.length > 0 && (
        <SpotlightCard
          spotlightColor="var(--color-chart-2)"
          spotlightSize={480}
          className="mt-8 space-y-3 p-5 sm:p-6"
        >
          <h3 className="text-sm font-semibold text-foreground">Past CAS Statements</h3>
          <AnimatedList className="divide-y divide-line">
            {batchesQuery.data.map((batch, index) => (
              <AnimatedListItem key={batch.id} index={index}>
                <div className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveBatchId(batch.id)}
                        className="text-left font-medium text-foreground underline hover:text-accent"
                      >
                        {batch.filename}
                      </button>
                      <BatchStatusBadge status={batch.status} />
                    </div>
                    <p className="tnum mt-0.5 text-foreground-muted">
                      Uploaded {dateFormatter.format(new Date(batch.createdAt))} • {batch.rowCount}{" "}
                      rows
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setActiveBatchId(batch.id)}
                    >
                      View Details
                    </Button>
                    {batch.status === "completed" && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={revertMutation.isPending}
                        onClick={() => handleRevert(batch.id)}
                      >
                        <RotateCcw className="mr-1 h-3 w-3" /> Revert
                      </Button>
                    )}
                    {isDiscardableStatus(batch.status) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deleteMutation.isPending}
                        onClick={() => setDeleteTarget(batch)}
                        className="text-expense hover:text-expense"
                      >
                        <Trash2 className="mr-1 h-3 w-3" /> Delete
                      </Button>
                    )}
                  </div>
                </div>
              </AnimatedListItem>
            ))}
          </AnimatedList>
        </SpotlightCard>
      )}

      {deleteTarget !== undefined && (
        <DeletePortfolioImportDialog
          batch={deleteTarget}
          isPending={deleteMutation.isPending}
          onCancel={() => setDeleteTarget(undefined)}
          onConfirm={() => void handleDelete()}
        />
      )}
    </section>
  );
}

function isDiscardableStatus(status: PortfolioImportBatch["status"]): boolean {
  return (
    status === "queued" ||
    status === "parsing" ||
    status === "needs_review" ||
    status === "ready" ||
    status === "failed"
  );
}

function DeletePortfolioImportDialog({
  batch,
  isPending,
  onCancel,
  onConfirm
}: Readonly<{
  batch: PortfolioImportBatch;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}>): ReactNode {
  return (
    <DialogSurface
      labelledBy="delete-portfolio-import-title"
      describedBy="delete-portfolio-import-description"
      role="alertdialog"
      onClose={onCancel}
    >
      <h2 id="delete-portfolio-import-title" className="text-lg font-bold text-foreground">
        Delete this CAS import?
      </h2>
      <p
        id="delete-portfolio-import-description"
        className="mt-2 text-sm leading-relaxed text-foreground-muted"
      >
        This permanently removes <strong className="text-foreground">{batch.filename}</strong> and
        its uncommitted review rows. It does not delete portfolio assets or committed position
        history. You can upload the same statement again immediately.
      </p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" disabled={isPending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="danger" disabled={isPending} onClick={onConfirm}>
          {isPending ? "Deleting..." : "Delete import"}
        </Button>
      </div>
    </DialogSurface>
  );
}

function RowItem({
  row,
  assetOptions,
  onUpdate
}: Readonly<{
  row: PortfolioImportRow;
  assetOptions: readonly { value: string; label: string }[];
  onUpdate: (update: {
    proposedAssetId?: string | null;
    proposedAction?: PortfolioImportRowAction;
    include?: boolean;
  }) => void;
}>): ReactNode {
  return (
    <tr className={!row.include ? "bg-surface-muted/20 opacity-40" : "hover:bg-surface-muted/35"}>
      <td className="p-3 text-center">
        <input
          type="checkbox"
          checked={row.include}
          onChange={(e) => onUpdate({ include: e.target.checked })}
          className="rounded border-line text-accent focus:ring-accent"
        />
      </td>
      <td className="max-w-xs p-3">
        <p className="truncate font-medium text-foreground">{row.displayName}</p>
        <p className="text-[11px] text-foreground-muted">
          Folio: {row.folioReferenceMasked ?? "N/A"} • {row.rowKind}
        </p>
      </td>
      <td className="p-3 font-mono text-[11px] text-foreground-muted">
        {row.isin ?? row.schemeCode ?? "—"}
      </td>
      <td className="tnum p-3 text-right font-mono text-foreground">
        {row.quantityMicroUnits !== null ? formatMicroUnits(row.quantityMicroUnits) : "—"}
      </td>
      <td className="tnum p-3 text-right font-mono text-foreground">
        {row.navMicroRupeesPerUnit !== undefined
          ? `₹${formatPricePerUnit(row.navMicroRupeesPerUnit)}`
          : "—"}
      </td>
      <td className="tnum p-3 text-right font-mono font-semibold text-foreground">
        {row.grossAmountMinor !== undefined ? formatMinor(row.grossAmountMinor) : "—"}
      </td>
      <td className="p-3">
        <RowMatchBadge status={row.matchStatus} />
      </td>
      <td className="min-w-44 p-3">
        <select
          value={row.proposedAssetId ?? ""}
          onChange={(e) => {
            const val = e.target.value;
            onUpdate({
              proposedAssetId: val !== "" ? val : null,
              proposedAction: val !== "" ? "append_event" : "create_asset"
            });
          }}
          className="min-h-10 w-full rounded-lg border border-line bg-surface-muted/45 px-2 py-1.5 text-base text-foreground focus:border-accent focus:outline-none sm:min-h-0 sm:py-1 sm:text-xs"
        >
          {assetOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </td>
    </tr>
  );
}

function BatchStatusBadge({
  status
}: Readonly<{ status: PortfolioImportBatch["status"] }>): ReactNode {
  switch (status) {
    case "completed":
      return <Badge variant="success">Committed</Badge>;
    case "ready":
      return <Badge variant="accent">Ready to Commit</Badge>;
    case "needs_review":
      return <Badge variant="pending">Needs Review</Badge>;
    case "parsing":
    case "queued":
    case "committing":
      return <Badge variant="pending">Processing</Badge>;
    case "reverting":
    case "reverted":
      return <Badge variant="reversed">Reverted</Badge>;
    case "failed":
      return <Badge variant="problem">Failed</Badge>;
    default:
      return <Badge variant="info">{status}</Badge>;
  }
}

function RowMatchBadge({
  status
}: Readonly<{ status: PortfolioImportRow["matchStatus"] }>): ReactNode {
  switch (status) {
    case "matched":
      return <Badge variant="success">Matched</Badge>;
    case "needs_confirmation":
      return <Badge variant="pending">Candidate</Badge>;
    case "unmatched":
      return <Badge variant="accent">New Asset</Badge>;
    case "ignored":
      return <Badge variant="info">Ignored</Badge>;
    default:
      return <Badge variant="info">{status}</Badge>;
  }
}
