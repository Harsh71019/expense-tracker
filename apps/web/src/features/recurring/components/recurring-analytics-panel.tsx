"use client";

import {
  formatSignedCompactMinor,
  type RecurringCadenceMixItem,
  type RecurringCategoryMixItem,
  type RecurringUpcomingItem
} from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";

import { RubberSegment, SpotlightCard } from "@/components/bits";
import { DonutChart, type DonutDatum } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const DONUT_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-4)",
  "var(--color-chart-3)",
  "var(--color-chart-6)",
  "var(--color-chart-5)",
  "var(--color-chart-2)"
] as const;

const MIX_MODES = [
  { value: "category", label: "By Category" },
  { value: "cadence", label: "By Cadence" }
] as const;

type MixMode = (typeof MIX_MODES)[number]["value"];

const SHORT_DATE = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata"
});

type RecurringAnalyticsPanelProps = Readonly<{
  cadenceMix: readonly RecurringCadenceMixItem[];
  categoryMix: readonly RecurringCategoryMixItem[];
  upcoming: readonly RecurringUpcomingItem[];
  onOpenUpcomingTab: () => void;
}>;

export function RecurringAnalyticsPanel({
  cadenceMix,
  categoryMix,
  upcoming,
  onOpenUpcomingTab
}: RecurringAnalyticsPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<MixMode>("category");

  const hasMix = cadenceMix.length > 0 || categoryMix.length > 0;
  if (!hasMix && upcoming.length === 0) return null;

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const donutData: DonutDatum[] =
    mode === "category"
      ? categoryMix.map((item, idx) => ({
          name: item.name,
          value: item.annualExpenseMinor,
          color: item.color ?? DONUT_COLORS[idx % DONUT_COLORS.length] ?? "var(--color-chart-1)"
        }))
      : cadenceMix.map((item, idx) => ({
          name: item.label,
          value: item.annualExpenseMinor,
          color: DONUT_COLORS[idx % DONUT_COLORS.length] ?? "var(--color-chart-1)"
        }));

  const legendItems =
    mode === "category"
      ? categoryMix.slice(0, 6).map((item, idx) => ({
          key: item.categoryId ?? item.name,
          label: item.name,
          sublabel: `${item.rulesCount} ${item.rulesCount === 1 ? "rule" : "rules"} · ${fmtCompact(item.monthlyEquivalentMinor)}/mo`,
          annualMinor: item.annualExpenseMinor,
          sharePct: item.sharePct,
          color: item.color ?? DONUT_COLORS[idx % DONUT_COLORS.length] ?? "var(--color-chart-1)"
        }))
      : cadenceMix.map((item, idx) => ({
          key: item.cadence,
          label: item.label,
          sublabel: `${item.rulesCount} ${item.rulesCount === 1 ? "rule" : "rules"} · ${fmtCompact(item.monthlyEquivalentMinor)}/mo`,
          annualMinor: item.annualExpenseMinor,
          sharePct: item.sharePct,
          color: DONUT_COLORS[idx % DONUT_COLORS.length] ?? "var(--color-chart-1)"
        }));

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
      {/* Left: Cadence / Category Donut */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={420}
        className="p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
              Annual Burn Mix
            </p>
            <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
              {mode === "category" ? "Recurring spend by category" : "Recurring spend by cadence"}
            </h2>
          </div>

          <RubberSegment
            options={MIX_MODES}
            value={mode}
            onChange={setMode}
            ariaLabel="Recurring mix breakdown"
            size="sm"
          />
        </div>

        {!hasMix ? (
          <p className="mt-6 rounded-2xl border border-dashed border-line bg-surface-muted/30 p-6 text-center text-xs text-foreground-muted">
            Add active expense rules to see category and cadence distribution.
          </p>
        ) : (
          <div className="mt-4 grid items-center gap-4 sm:grid-cols-[200px_1fr]">
            <div>
              {privacyMode ? (
                <div className="grid h-[180px] place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30 p-3 text-center">
                  <p className="font-mono text-2xs text-foreground-muted">Hidden in privacy mode</p>
                </div>
              ) : (
                <DonutChart
                  data={donutData}
                  height={190}
                  ariaLabel={
                    mode === "category"
                      ? "Annual recurring expense by category"
                      : "Annual recurring expense by cadence"
                  }
                />
              )}
            </div>

            <ul className="space-y-2">
              {legendItems.map((item) => (
                <li
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/35 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">{item.label}</p>
                      <p className="text-2xs text-foreground-muted">{item.sublabel}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tnum font-mono text-xs font-bold text-foreground">
                      {fmtCompact(item.annualMinor)}
                    </p>
                    <p className="tnum font-mono text-2xs text-foreground-muted">
                      {item.sharePct}%
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </SpotlightCard>

      {/* Right: 30-Day Upcoming Strip */}
      <SpotlightCard
        spotlightColor="var(--color-warning)"
        spotlightSize={360}
        className="p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-warning uppercase">
              Next 30 Days
            </p>
            <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
              Upcoming schedule
            </h2>
          </div>
          {upcoming.length > 0 ? (
            <button
              type="button"
              onClick={onOpenUpcomingTab}
              className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-1 font-mono text-2xs font-semibold text-accent transition-colors hover:border-accent/40"
            >
              View all ({upcoming.length})
            </button>
          ) : null}
        </div>

        {upcoming.length === 0 ? (
          <div className="mt-6 grid min-h-[160px] place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30 p-5 text-center text-xs text-foreground-muted">
            No scheduled postings in the next 30 days.
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {upcoming.slice(0, 5).map((item) => (
              <li
                key={`${item.recurringRuleId}-${item.dueAt.toISOString()}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/35 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {item.description}
                  </p>
                  <p className="mt-0.5 text-2xs text-foreground-muted">
                    {SHORT_DATE.format(item.dueAt)} ·{" "}
                    {item.daysUntil === 0
                      ? "Today"
                      : item.daysUntil === 1
                        ? "Tomorrow"
                        : `In ${item.daysUntil}d`}
                    {item.accountName !== null ? ` · ${item.accountName}` : ""}
                  </p>
                </div>
                <span
                  className={`tnum shrink-0 font-mono text-xs font-bold ${
                    item.type === "income" ? "text-income" : "text-foreground"
                  }`}
                >
                  {item.type === "income" ? "+" : "−"}
                  {fmtCompact(item.amountMinor)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SpotlightCard>
    </div>
  );
}
