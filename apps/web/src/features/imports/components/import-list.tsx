"use client";

import type { Account, ImportBatch } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { AnimatedList, AnimatedListItem, SpotlightCard } from "@/components/bits";
import { EmptyState } from "@/components/ui/empty-state";

import { ImportBatchStatus } from "./import-batch-status";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

function dateLine(batch: ImportBatch): string {
  if (batch.committedAt !== undefined)
    return `Committed ${dateFormatter.format(batch.committedAt)}`;
  if (batch.revertedAt !== undefined) return `Reverted ${dateFormatter.format(batch.revertedAt)}`;
  return `Uploaded ${dateFormatter.format(batch.createdAt)}`;
}

type ImportListProps = Readonly<{
  batches: readonly ImportBatch[];
  accounts: readonly Account[];
  onResume: (batch: ImportBatch) => void;
  onRevert: (batch: ImportBatch) => void;
  onDelete: (batch: ImportBatch) => void;
}>;

/**
 * Mirrors the API's DELETABLE_IMPORT_BATCH_STATUSES (import-batch.repository.ts):
 * only a batch that never posted anything to the ledger is deletable —
 * never committed or reverted (both still have real transaction rows
 * pointing at the batch) and never mid-workflow.
 */
function isDeletable(status: ImportBatch["status"]): boolean {
  return status === "pending" || status === "staged" || status === "failed";
}

export function ImportList({
  batches,
  accounts,
  onResume,
  onRevert,
  onDelete
}: ImportListProps): ReactNode {
  if (batches.length === 0) {
    return (
      <EmptyState
        title="No statements imported"
        description="Upload a CSV statement to review it before posting anything to your ledger."
      />
    );
  }

  return (
    <AnimatedList className="flex flex-col gap-3">
      {batches.map((batch, index) => {
        const account = accounts.find((item) => item.id === batch.accountId);
        return (
          <AnimatedListItem key={batch.id} index={index}>
            <SpotlightCard
              as="div"
              spotlightColor="var(--color-accent)"
              className="flex flex-wrap items-center gap-4.5 px-5.5 py-4.5 sm:px-6"
            >
              <div className="grid h-11.5 w-11.5 shrink-0 place-items-center rounded-xl border border-line bg-accent-glow/80 font-mono text-xs font-bold text-accent">
                CSV
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="truncate text-base font-semibold text-foreground">
                    {batch.filename}
                  </span>
                  <ImportBatchStatus status={batch.status} />
                </div>
                <p className="mt-0.5 text-[12.5px] font-medium text-foreground-muted">
                  {account?.name ?? "Unavailable account"} · {dateLine(batch)}
                </p>
                {batch.reconciliation === undefined ? null : (
                  <p className="tnum mt-1 font-mono text-2xs text-foreground-muted">
                    Statement range {batch.reconciliation.periodFrom} →{" "}
                    {batch.reconciliation.periodThrough}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-6.5">
                <div className="text-right">
                  <div className="tnum font-mono text-lg font-semibold text-foreground">
                    {batch.stats.total}
                  </div>
                  <div className="mt-0.5 text-2xs font-medium text-foreground-muted">rows</div>
                </div>
                <div className="text-right">
                  <div
                    className={`tnum font-mono text-lg font-semibold ${batch.stats.duplicates > 0 ? "text-warning" : "text-foreground-muted"}`}
                  >
                    {batch.stats.duplicates}
                  </div>
                  <div className="mt-0.5 text-2xs font-medium text-foreground-muted">dupes</div>
                </div>
                <div className="text-right">
                  <div className="tnum font-mono text-lg font-semibold text-accent">
                    {batch.stats.committed}
                  </div>
                  <div className="mt-0.5 text-2xs font-medium text-foreground-muted">posted</div>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                {batch.status === "committed" ? (
                  <button
                    type="button"
                    onClick={() => onRevert(batch)}
                    className="rounded-xl border border-expense/30 px-3.5 py-2 text-[13px] font-medium text-expense transition-colors duration-150 hover:bg-expense/10"
                  >
                    Revert
                  </button>
                ) : null}
                {batch.status === "staged" ? (
                  <button
                    type="button"
                    onClick={() => onResume(batch)}
                    className="rounded-xl bg-accent px-3.5 py-2 text-[13px] font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-strong"
                  >
                    Resume review
                  </button>
                ) : null}
                {isDeletable(batch.status) ? (
                  <button
                    type="button"
                    onClick={() => onDelete(batch)}
                    className="rounded-xl border border-line bg-surface-muted/45 px-3.5 py-2 text-[13px] font-medium text-foreground-muted transition-colors duration-150 hover:border-line-strong hover:bg-surface-muted hover:text-foreground"
                  >
                    Delete
                  </button>
                ) : null}
              </div>
            </SpotlightCard>
          </AnimatedListItem>
        );
      })}
    </AnimatedList>
  );
}
