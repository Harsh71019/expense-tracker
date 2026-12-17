"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type BillCardOverviewItem,
  type BillsOverviewSummary
} from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { BorderGlow, CountUp } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const CARD_SEGMENT_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-4)",
  "var(--color-chart-3)",
  "var(--color-chart-6)",
  "var(--color-chart-5)"
] as const;

type BillUtilizationHeroProps = Readonly<{
  summary: BillsOverviewSummary;
  cards: readonly BillCardOverviewItem[];
  selectedAccountId: string | undefined;
  onSelectCard: (accountId: string | undefined) => void;
}>;

export function BillUtilizationHero({
  summary,
  cards,
  selectedAccountId,
  onSelectCard
}: BillUtilizationHeroProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const totalDebt = summary.totalCardDebtMinor;
  const billedSharePct =
    totalDebt > 0 ? Math.min(100, Math.round((summary.totalDueMinor / totalDebt) * 100)) : 0;

  return (
    <BorderGlow glowColor="var(--color-chart-1)">
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        {/* Top Row: Total Card Liability + Billed vs Unbilled Breakdown */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
                Credit Card Exposure
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs text-foreground-muted">
                <span
                  className={`live-dot ${summary.overdueCount > 0 ? "text-expense" : "text-income"}`}
                  aria-hidden="true"
                />
                {summary.activeCardCount} {summary.activeCardCount === 1 ? "card" : "cards"} ·{" "}
                {summary.unpaidBillsCount} open {summary.unpaidBillsCount === 1 ? "bill" : "bills"}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="tnum text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {privacyMode ? (
                  "₹ ••••••"
                ) : (
                  <CountUp
                    value={summary.totalCardDebtMinor}
                    format={(value) => formatMinor(Math.round(value))}
                  />
                )}
              </span>
              <span className="text-sm font-medium text-foreground-muted">
                current card balance across active cards
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-2xl border border-warning/25 bg-warning/10 px-4 py-2.5">
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-warning uppercase">
                Billed Due
              </p>
              <p className="tnum mt-0.5 text-base font-bold text-foreground">
                {fmtCompact(summary.totalDueMinor)}
              </p>
            </div>

            <div className="rounded-2xl border border-accent/25 bg-accent/10 px-4 py-2.5">
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-accent uppercase">
                Unbilled Cycle
              </p>
              <p className="tnum mt-0.5 text-base font-bold text-foreground">
                {fmtCompact(summary.upcomingStatementBalanceMinor)}
              </p>
            </div>

            {summary.overdueMinor > 0 ? (
              <div className="rounded-2xl border border-expense/25 bg-expense/10 px-4 py-2.5">
                <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-expense uppercase">
                  Overdue
                </p>
                <p className="tnum mt-0.5 text-base font-bold text-expense">
                  {fmtCompact(summary.overdueMinor)}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Card Exposure Segmented Bar */}
        {cards.length > 0 && totalDebt > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-2xs text-foreground-muted">
              <span>Card balance mix ({billedSharePct}% billed in statements)</span>
              <span>Click a card below to filter bills</span>
            </div>
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted/80 p-0.5"
              role="group"
              aria-label="Filter bills by credit card balance share"
            >
              {cards
                .filter((card) => card.debtMinor > 0)
                .map((card, index) => {
                  const color =
                    CARD_SEGMENT_COLORS[index % CARD_SEGMENT_COLORS.length] ??
                    "var(--color-chart-1)";
                  const widthPct = Math.max(3, card.shareOfDebtPct);
                  const isSelected = selectedAccountId === card.accountId;
                  const dimmed = selectedAccountId !== undefined && !isSelected;
                  return (
                    <button
                      key={card.accountId}
                      type="button"
                      onClick={() => onSelectCard(isSelected ? undefined : card.accountId)}
                      aria-label={`Filter bills by ${card.accountName}: ${fmtCompact(card.debtMinor)} (${card.shareOfDebtPct}%)`}
                      aria-pressed={isSelected}
                      title={`${card.accountName}: ${fmtCompact(card.debtMinor)} (${card.shareOfDebtPct}%)`}
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: color,
                        opacity: dimmed ? 0.25 : 1
                      }}
                      className="h-full first:rounded-l-full last:rounded-r-full transition-opacity duration-200 hover:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                    />
                  );
                })}
            </div>
          </div>
        ) : null}

        {/* Interactive Per-Card Filter Chips */}
        {cards.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onSelectCard(undefined)}
              aria-pressed={selectedAccountId === undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedAccountId === undefined
                  ? "border-accent bg-accent/15 text-foreground"
                  : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
              }`}
            >
              All cards ({cards.length})
            </button>

            {cards.map((card, index) => {
              const isSelected = selectedAccountId === card.accountId;
              const color =
                CARD_SEGMENT_COLORS[index % CARD_SEGMENT_COLORS.length] ?? "var(--color-chart-1)";
              return (
                <button
                  key={card.accountId}
                  type="button"
                  onClick={() => onSelectCard(isSelected ? undefined : card.accountId)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                    isSelected
                      ? "border-accent bg-accent/15 text-foreground"
                      : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-foreground">{card.accountName}</span>
                  <span className="tnum font-mono text-2xs text-accent">
                    {fmtCompact(card.unpaidBillsMinor > 0 ? card.unpaidBillsMinor : card.debtMinor)}
                  </span>
                  {card.unreconciledCount > 0 ? (
                    <span className="rounded-full bg-warning/15 px-1.5 py-0.5 font-mono text-2xs font-semibold text-warning">
                      {card.unreconciledCount} rev
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </BorderGlow>
  );
}
