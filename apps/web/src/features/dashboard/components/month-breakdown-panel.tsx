"use client";

import {
  formatSignedCompactMinor,
  type SpendMix,
  type TopSpendingItem
} from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { DonutChart, type DonutDatum } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const CATEGORY_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-chart-6)"
] as const;

type MonthBreakdownPanelProps = Readonly<{
  spendMix: SpendMix;
  topSpending: readonly TopSpendingItem[];
  salaryMinor: number;
}>;

export function MonthBreakdownPanel({
  spendMix,
  topSpending,
  salaryMinor
}: MonthBreakdownPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmt = (minor: number): string => (privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor));

  const donutData: DonutDatum[] = [
    { name: "Essential", value: spendMix.essential.amountMinor, color: "var(--color-chart-2)" },
    { name: "Lifestyle", value: spendMix.lifestyle.amountMinor, color: "var(--color-chart-3)" },
    {
      name: "Uncategorized",
      value: spendMix.uncategorized.amountMinor,
      color: "var(--color-reversed)"
    }
  ];

  const maxCategoryMinor = topSpending[0]?.amountMinor ?? 1;

  return (
    <SpotlightCard spotlightColor="var(--color-chart-3)" spotlightSize={420} className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            Where Money Went
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            Spend mix &amp; top categories
          </h2>
        </div>
        <Link
          href="/reports"
          className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
        >
          Full report →
        </Link>
      </div>

      {spendMix.totalMinor === 0 && topSpending.length === 0 ? (
        <p className="mt-8 text-center text-sm text-foreground-muted">
          No categorized spending recorded in this window yet.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-5">
          {/* Compact Donut + Essential vs Lifestyle Split */}
          <div className="grid items-center gap-4 sm:grid-cols-[140px_1fr]">
            <div className="mx-auto w-[140px]">
              <DonutChart
                data={donutData}
                height={140}
                ariaLabel="Essential vs lifestyle spend mix"
              />
            </div>

            <div className="flex flex-col gap-2">
              {donutData.map((bucket) => {
                const pct =
                  spendMix.totalMinor > 0
                    ? Math.round((bucket.value / spendMix.totalMinor) * 100)
                    : 0;
                return (
                  <div
                    key={bucket.name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/35 px-3 py-1.5"
                  >
                    <span className="flex items-center gap-2 text-xs text-foreground-muted">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: bucket.color }}
                        aria-hidden="true"
                      />
                      {bucket.name}
                    </span>
                    <span className="tnum font-mono text-xs font-semibold text-foreground">
                      {fmt(bucket.value)} <span className="text-foreground-muted">({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top Categories Ranked Bars */}
          {topSpending.length > 0 ? (
            <div className="flex flex-col gap-2.5 border-t border-line pt-4">
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
                Top categories
              </p>
              {topSpending.slice(0, 5).map((item, idx) => {
                const barPct = Math.max(
                  4,
                  Math.round((item.amountMinor / Math.max(1, maxCategoryMinor)) * 100)
                );
                const salaryPct =
                  salaryMinor > 0 ? Math.round((item.amountMinor / salaryMinor) * 100) : null;
                const color =
                  item.color ??
                  CATEGORY_COLORS[idx % CATEGORY_COLORS.length] ??
                  "var(--color-chart-1)";
                const href =
                  item.categoryId === undefined
                    ? "/transactions"
                    : `/transactions?categoryId=${item.categoryId}`;

                return (
                  <Link
                    key={item.categoryId ?? item.name}
                    href={href}
                    className="group flex flex-col gap-1 rounded-xl px-1 py-0.5 transition-colors hover:bg-surface-muted/45"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground group-hover:text-accent">
                        {item.name}
                      </span>
                      <span className="tnum shrink-0 font-mono font-semibold text-foreground">
                        {fmt(item.amountMinor)}
                        {salaryPct !== null ? (
                          <span className="ml-1.5 text-2xs font-normal text-foreground-muted">
                            {salaryPct}% sal
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${barPct}%`, backgroundColor: color }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      )}
    </SpotlightCard>
  );
}
