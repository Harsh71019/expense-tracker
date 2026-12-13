"use client";

import { formatMinor } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { usePrivacy } from "@/lib/privacy/privacy-context";

export type ChartTooltipEntry = Readonly<{
  name?: string | number;
  value?: number | string | readonly (number | string)[];
  color?: string;
  dataKey?: string | number;
}>;

export type ChartTooltipProps = Readonly<{
  active?: boolean;
  label?: string | number;
  payload?: readonly ChartTooltipEntry[];
  formatValue?: (minor: number) => string;
  showNetDelta?: boolean;
}>;

function toNumericMinor(value: ChartTooltipEntry["value"]): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Glassmorphic Recharts tooltip with tabular monospace money formatting and privacy masking.
 */
export function ChartTooltip({
  active,
  label,
  payload,
  formatValue = formatMinor,
  showNetDelta = false
}: ChartTooltipProps): ReactNode {
  const { privacyMode } = usePrivacy();

  if (!active || payload === undefined || payload.length === 0) {
    return null;
  }

  const incomeEntry = payload.find((entry) => entry.dataKey === "incomeMinor");
  const expenseEntry = payload.find((entry) => entry.dataKey === "expenseMinor");
  const incomeMinor = incomeEntry !== undefined ? toNumericMinor(incomeEntry.value) : null;
  const expenseMinor = expenseEntry !== undefined ? toNumericMinor(expenseEntry.value) : null;
  const netMinor =
    showNetDelta && incomeMinor !== null && expenseMinor !== null
      ? incomeMinor - expenseMinor
      : null;

  return (
    <div className="glass-card min-w-[172px] rounded-2xl px-3.5 py-2.5 text-xs shadow-xl">
      {label !== undefined ? (
        <p className="mb-2 border-b border-line pb-1.5 font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
          {String(label)}
        </p>
      ) : null}
      <div className="flex flex-col gap-1.5">
        {payload.map((entry, idx) => {
          const numeric = toNumericMinor(entry.value);
          const display = privacyMode
            ? "₹ ••••••"
            : numeric !== null
              ? formatValue(Math.round(numeric))
              : String(entry.value ?? "—");
          return (
            <div
              key={`${String(entry.dataKey ?? entry.name ?? idx)}-${idx}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-2 text-foreground-muted">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: entry.color ?? "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>{String(entry.name ?? entry.dataKey ?? "")}</span>
              </span>
              <span className="tnum font-mono font-semibold text-foreground">{display}</span>
            </div>
          );
        })}
      </div>

      {netMinor !== null ? (
        <div className="mt-2 flex items-center justify-between gap-4 border-t border-line pt-1.5">
          <span className="text-foreground-muted">Net</span>
          <span
            className={`tnum font-mono font-semibold ${
              netMinor >= 0 ? "text-income" : "text-expense"
            }`}
          >
            {privacyMode
              ? "₹ ••••••"
              : `${netMinor >= 0 ? "+" : "-"}${formatValue(Math.abs(Math.round(netMinor)))}`}
          </span>
        </div>
      ) : null}
    </div>
  );
}
