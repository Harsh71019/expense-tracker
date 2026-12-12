"use client";

import { ExportCsvQuerySchema } from "@treasury-ops/shared";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { PageHeader } from "@/components/ui/page-header";
import { toast } from "@/lib/toast";

import { useExportCsv } from "../hooks/use-export-csv";
import { exportFilename, indiaCalendarDateEnd, indiaCalendarDateStart } from "../model/export";

export function ExportCsvForm(): ReactNode {
  const mutation = useExportCsv();
  const [mode, setMode] = useState<"all" | "range">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = ExportCsvQuerySchema.safeParse(
      mode === "all"
        ? {}
        : {
            ...(from === "" ? {} : { from: indiaCalendarDateStart(from) }),
            ...(to === "" ? {} : { to: indiaCalendarDateEnd(to) })
          }
    );
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the date range.");
      return;
    }
    if (
      parsed.data.from !== undefined &&
      parsed.data.to !== undefined &&
      parsed.data.from > parsed.data.to
    ) {
      setError("From date must be on or before the to date.");
      return;
    }
    try {
      const csv = await mutation.mutateAsync(parsed.data);
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      try {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = exportFilename;
        anchor.click();
        setStatus("Export prepared. Your browser will handle the download.");
        setError(undefined);
        toast.success("CSV export downloaded");
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (caught: unknown) {
      const message = caught instanceof Error ? caught.message : "Could not prepare the export.";
      setError(message);
      setStatus(undefined);
      toast.error(message);
    }
  }

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Tools / Export"
        title="Export transactions"
        description="Download posted transactions as a formula-injection-safe CSV with exact signed INR amounts."
      />

      <form className="glass-card space-y-5 rounded-3xl p-5 sm:p-7" onSubmit={submit}>
        <fieldset className="space-y-3">
          <legend className="font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase">
            Date range
          </legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface-muted/45 px-4 text-sm transition-colors has-[:checked]:border-accent/50 has-[:checked]:bg-accent-glow/30">
            <input
              type="radio"
              name="date-range-mode"
              checked={mode === "all"}
              onChange={() => setMode("all")}
            />
            All posted transactions
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface-muted/45 px-4 text-sm transition-colors has-[:checked]:border-accent/50 has-[:checked]:bg-accent-glow/30">
            <input
              type="radio"
              name="date-range-mode"
              checked={mode === "range"}
              onChange={() => setMode("range")}
            />
            Choose a range
          </label>
        </fieldset>
        {mode === "range" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase">
              <span>From (Asia/Kolkata)</span>
              <DatePicker
                id="export-from"
                aria-label="From (Asia/Kolkata)"
                placeholder="From date"
                value={from}
                onChange={setFrom}
              />
            </div>
            <div className="flex flex-col gap-1.5 font-mono text-2xs font-extrabold tracking-[0.25em] text-foreground-muted uppercase">
              <span>To (Asia/Kolkata)</span>
              <DatePicker
                id="export-to"
                aria-label="To (Asia/Kolkata)"
                placeholder="To date"
                value={to}
                onChange={setTo}
              />
            </div>
          </div>
        ) : null}
        {error === undefined ? null : (
          <p role="alert" className="text-sm text-expense">
            {error}
          </p>
        )}
        <p aria-live="polite" className="text-sm text-foreground-muted">
          {mutation.isPending ? "Preparing export…" : status}
        </p>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Preparing export…" : "Download CSV"}
        </Button>
      </form>

      <SpotlightCard as="section" hoverable={false} className="p-5 sm:p-6">
        <h2 className="font-bold text-foreground">Included columns</h2>
        <p className="mt-2 text-sm text-foreground-muted">
          Date, type, status, account, category, description, tags, and amount. Reversed and
          reversal entries are excluded.
        </p>
      </SpotlightCard>
    </section>
  );
}
