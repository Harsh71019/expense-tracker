"use client";

import type { SpendingWarningPage, SpendingWarningsOverview } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { BorderGlow } from "@/components/bits";

import { useSpendingWarnings } from "../hooks/use-spending-warnings";
import { useSpendingWarningsOverview } from "../hooks/use-spending-warnings-overview";
import { matchesWarningFilter, type SpendingWarningFilters } from "../model/filters";
import { AnalysisStatus } from "./analysis-status";
import { WarningFilters } from "./warning-filters";
import { WarningList } from "./warning-list";
import { WarningsKpiStrip } from "./warnings-kpi-strip";

export function SpendingWarningsPage({
  filters,
  initialPage,
  initialOverview
}: Readonly<{
  filters: SpendingWarningFilters;
  initialPage: SpendingWarningPage | null;
  initialOverview?: SpendingWarningsOverview | null | undefined;
}>): ReactNode {
  const overviewQuery = useSpendingWarningsOverview(initialOverview);
  const list = useSpendingWarnings(filters, initialPage);

  const overview = overviewQuery.data ?? initialOverview ?? undefined;
  const pages = list.data?.pages ?? (initialPage === null ? [] : [initialPage]);
  const rawItems = pages.flatMap((page) => page.items);
  const items = rawItems.filter((item) => matchesWarningFilter(item.kind, filters.filter));
  const analysis = pages.at(-1)?.analysis ?? overview?.analysis;
  const hasLoadError = list.isError && list.data === undefined && overview === undefined;

  return (
    <section className="w-full space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Planning · Patterns
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Spending patterns
            </h1>
          </div>

          <Link
            href="/reports"
            className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface-muted/50 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:text-accent"
          >
            Monthly Reports
          </Link>
        </div>
      </BorderGlow>

      {overview !== undefined ? <WarningsKpiStrip overview={overview} /> : null}

      <div>
        <AnalysisStatus
          analysis={analysis}
          hasLoadError={hasLoadError}
          onRetry={() => void list.refetch()}
        />
      </div>

      <div>
        <WarningFilters filters={filters} />

        {hasLoadError ? null : (
          <WarningList
            items={items}
            filter={filters.filter}
            analysisStatus={analysis?.status ?? "unavailable"}
            hasNextPage={list.hasNextPage}
            isFetchingNextPage={list.isFetchingNextPage}
            hasNextPageError={list.isFetchNextPageError}
            onLoadMore={() => void list.fetchNextPage()}
          />
        )}
      </div>
    </section>
  );
}
