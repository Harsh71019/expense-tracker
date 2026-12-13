"use client";

import {
  ExportCsvQuerySchema,
  formatSignedCompactMinor,
  type ExportCsvQuery
} from "@treasury-ops/shared";
import { Download } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { BorderGlow, CountUp, SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import { toast } from "@/lib/toast";

import { useExportCsv } from "../hooks/use-export-csv";
import { useExportPreview } from "../hooks/use-export-preview";
import { exportFilename, indiaCalendarDateEnd, indiaCalendarDateStart } from "../model/export";

const shortDateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

function currentISTDateParts(): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit"
  }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === "year")?.value ?? "2026");
  const m = Number(parts.find((p) => p.type === "month")?.value ?? "1");
  return { year: y, month: m };
}

function isoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function ExportCsvForm(): ReactNode {
  const { privacyMode } = usePrivacy();
  const mutation = useExportCsv();
  const [mode, setMode] = useState<"all" | "range">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<string>();

  const previewQueryParsed = ExportCsvQuerySchema.safeParse(
    mode === "all"
      ? {}
      : {
          ...(from === "" ? {} : { from: indiaCalendarDateStart(from) }),
          ...(to === "" ? {} : { to: indiaCalendarDateEnd(to) })
        }
  );
  const validRange =
    previewQueryParsed.success &&
    !(
      previewQueryParsed.data.from !== undefined &&
      previewQueryParsed.data.to !== undefined &&
      previewQueryParsed.data.from > previewQueryParsed.data.to
    );
  const effectivePreviewQuery: ExportCsvQuery = validRange ? previewQueryParsed.data : {};
  const previewQuery = useExportPreview(effectivePreviewQuery, validRange);
  const preview = previewQuery.data;

  function applyPreset(preset: "all" | "this_month" | "last_3m" | "fy_india"): void {
    setError(undefined);
    if (preset === "all") {
      setMode("all");
      setFrom("");
      setTo("");
      return;
    }
    const { year, month } = currentISTDateParts();
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    setMode("range");
    if (preset === "this_month") {
      setFrom(isoDate(year, month, 1));
      setTo(isoDate(year, month, lastDay));
    } else if (preset === "last_3m") {
      const start = new Date(Date.UTC(year, month - 3, 1));
      setFrom(isoDate(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
      setTo(isoDate(year, month, lastDay));
    } else {
      const fyStartYear = month >= 4 ? year : year - 1;
      setFrom(isoDate(fyStartYear, 4, 1));
      setTo(isoDate(fyStartYear + 1, 3, 31));
    }
  }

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
    <section className="space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Tools / Export
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Export transactions
            </h1>
          </div>
          <span className="rounded-full border border-line bg-surface-muted/50 px-3 py-1 font-mono text-2xs font-semibold text-foreground-muted">
            Formula-safe CSV · IST dates
          </span>
        </div>
      </BorderGlow>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => applyPreset("this_month")}
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-accent/50"
        >
          <p className="font-mono text-2xs font-semibold text-accent uppercase">Preset</p>
          <p className="mt-1 text-sm font-bold text-foreground">This Month</p>
          <p className="mt-0.5 text-xs text-foreground-muted">Current IST month cycle</p>
        </button>
        <button
          type="button"
          onClick={() => applyPreset("last_3m")}
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-accent/50"
        >
          <p className="font-mono text-2xs font-semibold text-accent uppercase">Preset</p>
          <p className="mt-1 text-sm font-bold text-foreground">Last 3 Months</p>
          <p className="mt-0.5 text-xs text-foreground-muted">Quarterly statement export</p>
        </button>
        <button
          type="button"
          onClick={() => applyPreset("fy_india")}
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-accent/50"
        >
          <p className="font-mono text-2xs font-semibold text-accent uppercase">Preset</p>
          <p className="mt-1 text-sm font-bold text-foreground">FY Tax Pack</p>
          <p className="mt-0.5 text-xs text-foreground-muted">Apr – Mar Indian FY span</p>
        </button>
        <button
          type="button"
          onClick={() => applyPreset("all")}
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-accent/50"
        >
          <p className="font-mono text-2xs font-semibold text-accent uppercase">Preset</p>
          <p className="mt-1 text-sm font-bold text-foreground">Full Ledger</p>
          <p className="mt-0.5 text-xs text-foreground-muted">Complete posted archive</p>
        </button>
      </div>

      {preview !== undefined ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <SpotlightCard spotlightColor="var(--color-accent)" className="p-4">
            <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
              Matching Rows
            </p>
            <p className="tnum mt-1.5 font-mono text-xl font-bold text-foreground">
              <CountUp value={preview.rowCount} />
            </p>
          </SpotlightCard>
          <SpotlightCard spotlightColor="var(--color-income)" className="p-4">
            <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
              Total Inflow
            </p>
            <p className="tnum mt-1.5 font-mono text-xl font-bold text-income">
              {privacyMode ? "₹ ••••••" : formatSignedCompactMinor(preview.totalInflowMinor)}
            </p>
          </SpotlightCard>
          <SpotlightCard spotlightColor="var(--color-expense)" className="p-4">
            <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
              Total Outflow
            </p>
            <p className="tnum mt-1.5 font-mono text-xl font-bold text-foreground">
              {privacyMode ? "₹ ••••••" : formatSignedCompactMinor(preview.totalOutflowMinor)}
            </p>
          </SpotlightCard>
          <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-4">
            <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
              Date Span
            </p>
            <p className="tnum mt-1.5 font-mono text-xs font-bold text-foreground">
              {preview.earliestOccurredAt && preview.latestOccurredAt
                ? `${shortDateFmt.format(preview.earliestOccurredAt)} → ${shortDateFmt.format(preview.latestOccurredAt)}`
                : "No rows in range"}
            </p>
          </SpotlightCard>
        </div>
      ) : null}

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
        <Button type="submit" className="rounded-full" disabled={mutation.isPending}>
          <Download className="mr-1.5 h-4 w-4" />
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
