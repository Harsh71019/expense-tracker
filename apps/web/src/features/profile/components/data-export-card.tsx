"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useExportCsv } from "@/features/export/hooks/use-export-csv";
import { useExportPreview } from "@/features/export/hooks/use-export-preview";
import { userErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";

const FULL_LEDGER_QUERY = {} as const;

function triggerCsvDownload(csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "treasury-ops-export.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function DataExportCard(): ReactNode {
  const preview = useExportPreview(FULL_LEDGER_QUERY);
  const exportCsv = useExportCsv();

  async function handleDownload(): Promise<void> {
    try {
      const csv = await exportCsv.mutateAsync(FULL_LEDGER_QUERY);
      triggerCsvDownload(csv);
      toast.success("Ledger CSV downloaded");
    } catch (thrown: unknown) {
      toast.error(userErrorMessage(thrown, "Could not export your transactions."));
    }
  }

  return (
    <SpotlightCard
      as="section"
      hoverable={false}
      className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Data portability
            </p>
            <h2 className="mt-1 text-base font-bold tracking-tight text-foreground">
              Full ledger CSV export
            </h2>
          </div>
          <FileSpreadsheet className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        </div>

        <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
          Download a formula-safe CSV copy of all posted transactions in your ledger for backups or
          spreadsheet analysis.
        </p>

        <div className="mt-4 rounded-2xl border border-line bg-surface-muted/40 px-3.5 py-3">
          <p className="font-mono text-2xs text-foreground-muted uppercase">Exportable rows</p>
          <p className="tnum mt-1 font-mono text-lg font-bold text-foreground">
            {preview.isLoading
              ? "Counting…"
              : preview.data !== undefined
                ? `${preview.data.rowCount.toLocaleString("en-IN")} transactions`
                : "Unavailable"}
          </p>
        </div>
      </div>

      <div className="pt-1">
        <Button
          type="button"
          variant="secondary"
          disabled={exportCsv.isPending || preview.data?.rowCount === 0}
          onClick={() => void handleDownload()}
          className="gap-2"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {exportCsv.isPending ? "Preparing CSV…" : "Download ledger CSV"}
        </Button>
      </div>
    </SpotlightCard>
  );
}
