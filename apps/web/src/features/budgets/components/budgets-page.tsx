"use client";

import type {
  BudgetPage,
  BudgetProgress,
  BudgetsOverviewResponse,
  Category
} from "@treasury-ops/shared";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, BorderGlow, RubberSegment } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/lib/toast";

import { useArchiveBudget } from "../hooks/use-budget-mutations";
import { useBudgets } from "../hooks/use-budgets";
import { useBudgetsOverview } from "../hooks/use-budgets-overview";
import { monthLabel } from "../model/presentation";
import { ArchiveBudgetDialog } from "./archive-budget-dialog";
import { BudgetCard } from "./budget-card";
import { BudgetForm } from "./budget-form";
import { BudgetOverview } from "./budget-overview";
import { BudgetsAnalyticsPanel } from "./budgets-analytics-panel";
import { BudgetsKpiStrip } from "./budgets-kpi-strip";

const PAGE_SIZE = 50;

type StatusFilter = "all" | "attention" | "under" | "inactive";

function shiftMonth(month: string, delta: number): string {
  const [yStr, mStr] = month.split("-");
  const date = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

type BudgetsPageProps = Readonly<{
  initialPage: BudgetPage | null;
  categories: readonly Category[];
  initialOverview?: BudgetsOverviewResponse | null;
}>;

export function BudgetsPage({
  initialPage,
  categories,
  initialOverview
}: BudgetsPageProps): ReactNode {
  const defaultPeriod = initialOverview?.period ?? initialPage?.month;
  const [period, setPeriod] = useState<string | undefined>(defaultPeriod);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<BudgetProgress>();
  const [archiveTarget, setArchiveTarget] = useState<BudgetProgress>();
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState("");

  const overviewQuery = useBudgetsOverview(period, includeArchived, initialOverview, defaultPeriod);
  const query = useBudgets({
    includeArchived,
    limit: PAGE_SIZE,
    ...(includeArchived || initialPage === null ? {} : { initialPage })
  });
  const archive = useArchiveBudget();

  const overviewData =
    overviewQuery.data ?? (includeArchived ? undefined : (initialOverview ?? undefined));
  const pages = query.data?.pages ?? [];
  const firstPage = pages[0] ?? (includeArchived ? undefined : (initialPage ?? undefined));

  const activeMonth = overviewData?.period ?? period ?? firstPage?.month;
  const currentMonth = overviewData?.currentMonth ?? initialOverview?.currentMonth;
  const isCurrentMonth =
    overviewData?.isCurrentMonth ?? (activeMonth === undefined || activeMonth === currentMonth);

  const rawItems: readonly BudgetProgress[] =
    overviewData !== undefined ? overviewData.items : pages.flatMap((page) => page.items);

  const items = rawItems.filter((progress) => {
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase().trim();
      if (!progress.category.name.toLowerCase().includes(q)) return false;
    }
    if (statusFilter === "attention") {
      return (
        progress.isEffective && (progress.state === "approaching" || progress.state === "reached")
      );
    }
    if (statusFilter === "under") {
      return progress.isEffective && progress.state === "under";
    }
    if (statusFilter === "inactive") {
      return !progress.isEffective;
    }
    return true;
  });

  const expenseCategories = categories.filter(
    (category) => category.kind === "expense" && !category.isArchived
  );
  const attention = items.filter(
    (item) => item.isEffective && (item.state === "approaching" || item.state === "reached")
  );
  const onTrack = items.filter((item) => item.isEffective && item.state === "under");
  const inactive = items.filter((item) => !item.isEffective);

  function openEditor(progress?: BudgetProgress): void {
    setEditTarget(progress);
    setEditorOpen(true);
  }

  function closeEditor(): void {
    setEditorOpen(false);
    setEditTarget(undefined);
  }

  function announce(message: string): void {
    setStatus(message);
    toast.success(message);
  }

  async function confirmArchive(): Promise<void> {
    if (archiveTarget === undefined) {
      return;
    }
    try {
      await archive.mutateAsync(archiveTarget.budget.id);
      const message = `${archiveTarget.category.name} budget archived.`;
      setArchiveTarget(undefined);
      announce(message);
    } catch {
      toast.error("Could not archive this budget");
    }
  }

  function renderGroup(title: string, group: readonly BudgetProgress[]): ReactNode {
    if (group.length === 0 || activeMonth === undefined) {
      return null;
    }
    return (
      <section aria-labelledby={`budget-group-${title.toLowerCase().replaceAll(" ", "-")}`}>
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <h2
            id={`budget-group-${title.toLowerCase().replaceAll(" ", "-")}`}
            className="text-lg font-bold tracking-tight text-foreground"
          >
            {title}
          </h2>
          <span className="tnum rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs font-semibold text-foreground-muted">
            {group.length}
          </span>
        </div>
        <AnimatedList className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {group.map((progress, index) => (
            <AnimatedListItem key={progress.budget.id} index={index}>
              <BudgetCard
                progress={progress}
                month={activeMonth}
                onEdit={openEditor}
                onArchive={setArchiveTarget}
              />
            </AnimatedListItem>
          ))}
        </AnimatedList>
      </section>
    );
  }

  const isLoading =
    overviewData === undefined &&
    firstPage === undefined &&
    (overviewQuery.isPending || query.isPending);
  const isError =
    overviewData === undefined &&
    firstPage === undefined &&
    (overviewQuery.isError || query.isError);

  return (
    <section className="space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
                {activeMonth === undefined
                  ? "Planning · Monthly"
                  : `Planning · ${monthLabel(activeMonth)}`}
              </p>
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Monthly budgets
              </h1>
            </div>

            {activeMonth !== undefined ? (
              <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted/60 p-1">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => setPeriod(shiftMonth(activeMonth, -1))}
                  className="grid h-9 w-9 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="tnum px-2 font-mono text-xs font-semibold text-foreground">
                  {monthLabel(activeMonth)}
                </span>
                <button
                  type="button"
                  aria-label="Next month"
                  disabled={isCurrentMonth}
                  onClick={() => setPeriod(shiftMonth(activeMonth, 1))}
                  className="grid h-9 w-9 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-surface-elevated hover:text-foreground disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                {!isCurrentMonth && currentMonth !== undefined ? (
                  <button
                    type="button"
                    onClick={() => setPeriod(currentMonth)}
                    className="min-h-9 rounded-full bg-accent-glow px-3 py-1 font-mono text-2xs font-semibold text-accent hover:bg-accent/20"
                  >
                    Today
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <Button
            type="button"
            className="rounded-full"
            disabled={expenseCategories.length === 0}
            onClick={() => openEditor()}
          >
            <Plus className="mr-1 h-4 w-4" /> Add budget
          </Button>
        </div>
      </BorderGlow>

      {isLoading ? (
        <p className="py-16 text-center text-sm text-foreground-muted">Loading budgets…</p>
      ) : isError ? (
        <EmptyState
          title="Budgets are unavailable"
          description="The live monthly totals could not be loaded. Try again in a moment."
          action={
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                void overviewQuery.refetch();
                void query.refetch();
              }}
            >
              Try again
            </Button>
          }
        />
      ) : overviewData === undefined && firstPage === undefined ? null : (
        <>
          {overviewData !== undefined ? (
            <>
              <BudgetsKpiStrip summary={overviewData.summary} />
              <BudgetsAnalyticsPanel data={overviewData} />
            </>
          ) : firstPage !== undefined ? (
            <BudgetOverview overview={firstPage.overview} />
          ) : null}

          <div
            className={`glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 transition-all duration-200 ${
              searchQuery.trim() !== "" || statusFilter !== "all"
                ? "border-accent/45"
                : "border-line"
            }`}
          >
            <div className="flex min-w-52 flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface-muted/45 px-3.5 transition-colors focus-within:border-accent/60 focus-within:bg-surface-muted/80 focus-within:ring-2 focus-within:ring-accent/20">
              <span className="text-sm font-semibold text-foreground-muted/70" aria-hidden="true">
                ⌕
              </span>
              <input
                value={searchQuery}
                name="budgetSearch"
                autoComplete="off"
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search budgets by category name…"
                aria-label="Search budgets"
                className="min-h-10 w-full bg-transparent py-2 text-base text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
              />
              {searchQuery !== "" && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search input"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs text-foreground-muted hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  ✕
                </button>
              )}
            </div>

            <RubberSegment<StatusFilter>
              ariaLabel="Filter budgets by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "All" },
                { value: "attention", label: "Attention" },
                { value: "under", label: "On track" },
                { value: "inactive", label: "Inactive" }
              ]}
            />
          </div>

          {rawItems.length === 0 ? (
            <EmptyState
              title={
                expenseCategories.length === 0
                  ? "Create an expense category first"
                  : "No monthly budgets yet"
              }
              description={
                expenseCategories.length === 0 ? (
                  <>
                    An active expense category is required.{" "}
                    <Link href="/categories" className="font-semibold text-accent">
                      Manage categories
                    </Link>
                    .
                  </>
                ) : (
                  <>
                    Budgets are optional planning limits. Review{" "}
                    <Link href="/reports" className="font-semibold text-accent">
                      prior spending in Reports
                    </Link>{" "}
                    before choosing an amount.
                  </>
                )
              }
              action={
                expenseCategories.length === 0 ? undefined : (
                  <Button type="button" onClick={() => openEditor()}>
                    Add your first budget
                  </Button>
                )
              }
            />
          ) : items.length === 0 ? (
            <EmptyState
              title="No matching budgets"
              description="Try clearing the search query or status filter."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="space-y-7">
              {renderGroup("Needs attention", attention)}
              {renderGroup("On track", onTrack)}
              {renderGroup("Inactive", inactive)}
            </div>
          )}

          {overviewData === undefined && query.hasNextPage ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="secondary"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage ? "Loading…" : "Load more budgets"}
              </Button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(event) => setIncludeArchived(event.target.checked)}
                className="h-5 w-5 accent-accent"
              />
              Show inactive budgets
            </label>
            <p className="text-xs text-foreground-muted">
              Alerts are recorded once at 80% and 100% utilization each month.
            </p>
          </div>
        </>
      )}

      <p aria-live="polite" className="sr-only">
        {status}
      </p>

      {editorOpen ? (
        <BudgetForm
          key={editTarget?.budget.id ?? "new-budget"}
          categories={expenseCategories}
          budgets={[...rawItems]}
          {...(editTarget === undefined ? {} : { initialProgress: editTarget })}
          onClose={closeEditor}
          onSaved={announce}
        />
      ) : null}
      {archiveTarget === undefined ? null : (
        <ArchiveBudgetDialog
          progress={archiveTarget}
          isPending={archive.isPending}
          onCancel={() => setArchiveTarget(undefined)}
          onConfirm={() => void confirmArchive()}
        />
      )}
    </section>
  );
}
