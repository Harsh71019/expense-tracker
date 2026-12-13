"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type AccountType,
  type AccountTypeSummary,
  type AccountsOverviewSummary
} from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { BorderGlow, CountUp } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { getAccountTypeMeta } from "./account-type-meta";

type AccountsTreasuryHeroProps = Readonly<{
  summary: AccountsOverviewSummary;
  byType: readonly AccountTypeSummary[];
  activeFilter: "all" | AccountType;
  onSelectType: (type: "all" | AccountType) => void;
}>;

export function AccountsTreasuryHero({
  summary,
  byType,
  activeFilter,
  onSelectType
}: AccountsTreasuryHeroProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const isNegativeNet = summary.netPositionMinor < 0;
  const totalSegmentMagnitude = byType.reduce((acc, item) => acc + Math.abs(item.balanceMinor), 0);

  return (
    <BorderGlow glowColor="var(--color-chart-1)">
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        {/* Top Row: Net Account Position + Assets & Liabilities pills */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
                Treasury Position
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs text-foreground-muted">
                <span className="live-dot text-income" aria-hidden="true" />
                {summary.activeCount} active
                {summary.archivedCount > 0 ? ` · ${summary.archivedCount} archived` : ""}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                className={`tnum text-3xl font-bold tracking-tight sm:text-4xl ${
                  isNegativeNet ? "text-expense" : "text-foreground"
                }`}
              >
                {privacyMode ? (
                  "₹ ••••••"
                ) : (
                  <CountUp
                    value={Math.abs(summary.netPositionMinor)}
                    format={(value) =>
                      `${isNegativeNet ? "−" : ""}${formatMinor(Math.round(value))}`
                    }
                  />
                )}
              </span>
              <span className="text-sm font-medium text-foreground-muted">
                net across active accounts
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2.5 rounded-2xl border border-income/25 bg-income/10 px-4 py-2.5">
              <div>
                <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-income uppercase">
                  Assets
                </p>
                <p className="tnum mt-0.5 text-base font-bold text-foreground">
                  {fmtCompact(summary.totalAssetsMinor)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-expense/25 bg-expense/10 px-4 py-2.5">
              <div>
                <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-expense uppercase">
                  Liabilities
                </p>
                <p
                  className={`tnum mt-0.5 text-base font-bold ${
                    summary.totalLiabilitiesMinor > 0 ? "text-expense" : "text-foreground"
                  }`}
                >
                  {fmtCompact(summary.totalLiabilitiesMinor)}
                </p>
              </div>
            </div>

            {summary.investmentBalanceMinor !== 0 ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-violet-500/25 bg-violet-500/10 px-4 py-2.5">
                <div>
                  <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-violet-400 uppercase">
                    Invested
                  </p>
                  <p className="tnum mt-0.5 text-base font-bold text-foreground">
                    {fmtCompact(summary.investmentBalanceMinor)}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Segmented Capital Allocation Bar */}
        {byType.length > 0 && totalSegmentMagnitude > 0 ? (
          <div className="space-y-2.5">
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted/80 p-0.5"
              role="img"
              aria-label="Account balance mix by type"
            >
              {byType.map((entry) => {
                const meta = getAccountTypeMeta(entry.type);
                const widthPct = Math.max(
                  2,
                  (Math.abs(entry.balanceMinor) / totalSegmentMagnitude) * 100
                );
                const isSelected = activeFilter === entry.type;
                const dimmed = activeFilter !== "all" && !isSelected;
                return (
                  <button
                    key={entry.type}
                    type="button"
                    onClick={() => onSelectType(isSelected ? "all" : entry.type)}
                    title={`${meta.label}: ${fmtCompact(entry.balanceMinor)} (${entry.sharePct}%)`}
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: meta.color,
                      opacity: dimmed ? 0.25 : 1
                    }}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-opacity duration-200 hover:opacity-100 focus-visible:outline-none"
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {byType.map((entry) => {
                const meta = getAccountTypeMeta(entry.type);
                const isSelected = activeFilter === entry.type;
                return (
                  <button
                    key={entry.type}
                    type="button"
                    onClick={() => onSelectType(isSelected ? "all" : entry.type)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-2xs transition-colors ${
                      isSelected
                        ? "border-accent/50 bg-accent/15 text-foreground"
                        : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-foreground">{meta.pluralLabel}</span>
                    <span className="tnum">{fmtCompact(entry.balanceMinor)}</span>
                    <span className="tnum opacity-70">{entry.sharePct}%</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </BorderGlow>
  );
}
