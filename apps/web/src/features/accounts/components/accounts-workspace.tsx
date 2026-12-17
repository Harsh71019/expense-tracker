"use client";

import type {
  AccountOverviewItem,
  AccountType,
  AccountsOverview,
  AccountsOverviewRange
} from "@treasury-ops/shared";
import { ArrowRightLeft, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, RubberSegment } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

import { useAccountsOverview } from "../hooks/use-accounts-overview";
import { AccountCard } from "./account-card";
import {
  ArchiveAccountDialog,
  CardCycleDialog,
  CreateAccountDialog,
  RenameAccountDialog
} from "./account-dialogs";
import { ACCOUNT_TYPE_LIST } from "./account-type-meta";
import { AccountsAnalyticsPanel } from "./accounts-analytics-panel";
import { AccountsKpiStrip } from "./accounts-kpi-strip";
import { AccountsTreasuryHero } from "./accounts-treasury-hero";

const RANGE_OPTIONS = [
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
  { value: "1y", label: "1Y" }
] as const;

const SORT_OPTIONS = [
  { value: "balance", label: "Balance" },
  { value: "activity", label: "Activity" },
  { value: "name", label: "Name" }
] as const;

type SortMode = (typeof SORT_OPTIONS)[number]["value"];
type TypeFilter = "all" | AccountType;

export type AccountsWorkspaceProps = Readonly<{
  initialOverview: AccountsOverview | null;
}>;

export function AccountsWorkspace({ initialOverview }: AccountsWorkspaceProps): ReactNode {
  const [range, setRange] = useState<AccountsOverviewRange>(initialOverview?.range ?? "30d");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("balance");
  const [searchQuery, setSearchQuery] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [renaming, setRenaming] = useState<AccountOverviewItem | null>(null);
  const [configuring, setConfiguring] = useState<AccountOverviewItem | null>(null);
  const [archiving, setArchiving] = useState<AccountOverviewItem | null>(null);

  const overviewQuery = useAccountsOverview(range, includeArchived, initialOverview);
  const overview = overviewQuery.data ?? initialOverview;

  const accounts = useMemo(() => overview?.accounts ?? [], [overview]);
  const summary = overview?.summary ?? null;
  const byType = overview?.byType ?? [];

  const typeCounts = useMemo(() => {
    const counts: Record<AccountType, number> = {
      bank: 0,
      credit_card: 0,
      cash: 0,
      wallet: 0,
      investment: 0
    };
    for (const item of accounts) {
      if (!item.isArchived || includeArchived) {
        counts[item.type] += 1;
      }
    }
    return counts;
  }, [accounts, includeArchived]);

  const visibleAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = accounts.filter((item) => {
      if (!includeArchived && item.isArchived) return false;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (q !== "" && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      // Always keep archived accounts at the bottom when shown
      if (a.isArchived !== b.isArchived) return a.isArchived ? 1 : -1;
      if (sortMode === "balance") return Math.abs(b.balanceMinor) - Math.abs(a.balanceMinor);
      if (sortMode === "activity") {
        if (b.transactionCount !== a.transactionCount) {
          return b.transactionCount - a.transactionCount;
        }
        const aTime = a.lastActivityAt?.getTime() ?? 0;
        const bTime = b.lastActivityAt?.getTime() ?? 0;
        return bTime - aTime;
      }
      return a.name.localeCompare(b.name);
    });
  }, [accounts, includeArchived, searchQuery, sortMode, typeFilter]);

  const hasAnyAccounts = summary !== null && summary.activeCount + summary.archivedCount > 0;
  const hasActiveFilters = typeFilter !== "all" || searchQuery.trim() !== "" || includeArchived;

  return (
    <section className="flex flex-col gap-6 pt-2 animate-fade-in">
      {/* Compact Top Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Accounts
            </h1>
          </div>

          <RubberSegment
            options={RANGE_OPTIONS}
            value={range}
            onChange={setRange}
            ariaLabel="Accounts activity range"
            size="sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/transfers"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            <ArrowRightLeft className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Transfer
          </Link>
          <Link
            href="/transactions"
            className="hidden items-center gap-1 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground sm:inline-flex"
          >
            Ledger
          </Link>
          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>New account</span>
          </Button>
        </div>
      </header>

      {overview === null ? (
        overviewQuery.isError ? (
          <EmptyState
            title="Could not load accounts overview"
            description="The accounts overview endpoint did not respond. Retry in a moment or verify the API server is up to date."
            action={
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  void overviewQuery.refetch();
                }}
              >
                Retry
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-28 animate-pulse rounded-3xl border border-line bg-panel"
              />
            ))}
          </div>
        )
      ) : !hasAnyAccounts ? (
        <EmptyState
          title="No accounts yet"
          description="Accounts are where every transaction, transfer, and statement import lands. Add your first bank, card, or wallet to unlock live treasury tracking."
          action={
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Create account</span>
            </Button>
          }
        />
      ) : (
        <>
          {/* Row 0: 4 Accountability KPI Cards */}
          {summary !== null ? (
            <AccountsKpiStrip summary={summary} range={range} accounts={accounts} />
          ) : null}

          {/* Row 1: Treasury Position Hero + Segmented Capital Mix */}
          {summary !== null ? (
            <AccountsTreasuryHero
              summary={summary}
              byType={byType}
              activeFilter={typeFilter}
              onSelectType={setTypeFilter}
            />
          ) : null}

          {/* Row 2: Account Comparison & Cashflow Analytics */}
          <AccountsAnalyticsPanel accounts={accounts} range={range} />

          {/* Row 3: Search, Type Filter & Sort Bar */}
          <div className="flex flex-col gap-3 rounded-3xl border border-line bg-panel p-4 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Search */}
              <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-foreground-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search accounts…"
                  aria-label="Search accounts"
                  className="h-11 w-full rounded-full border border-line bg-surface-muted/50 pr-10 pl-9 text-base text-foreground placeholder:text-foreground-muted focus:border-accent focus:outline-none sm:h-9 sm:pr-8 sm:text-xs"
                />
                {searchQuery !== "" ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-foreground-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {/* Sort + Archived */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal
                    className="h-3.5 w-3.5 text-foreground-muted"
                    aria-hidden="true"
                  />
                  <RubberSegment
                    options={SORT_OPTIONS}
                    value={sortMode}
                    onChange={setSortMode}
                    ariaLabel="Sort accounts"
                    size="sm"
                  />
                </div>

                {summary !== null && summary.archivedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setIncludeArchived((current) => !current)}
                    aria-pressed={includeArchived}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-2xs font-semibold transition-colors ${
                      includeArchived
                        ? "border-accent/40 bg-accent/15 text-accent"
                        : "border-line bg-surface-muted/45 text-foreground-muted hover:border-line-strong hover:text-foreground"
                    }`}
                  >
                    <span>Archived ({summary.archivedCount})</span>
                  </button>
                ) : null}
              </div>
            </div>

            {/* Type Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-3">
              <button
                type="button"
                onClick={() => setTypeFilter("all")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  typeFilter === "all"
                    ? "border-accent/40 bg-accent/15 text-accent"
                    : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
                }`}
              >
                <span>All</span>
                <span className="tnum font-mono text-2xs opacity-80">{accounts.length}</span>
              </button>

              {ACCOUNT_TYPE_LIST.map((meta) => {
                const count = typeCounts[meta.value];
                const Icon = meta.icon;
                const active = typeFilter === meta.value;
                return (
                  <button
                    key={meta.value}
                    type="button"
                    onClick={() => setTypeFilter(active ? "all" : meta.value)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "border-accent/40 bg-accent/15 text-accent"
                        : "border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{meta.pluralLabel}</span>
                    {count > 0 ? (
                      <span className="tnum font-mono text-2xs opacity-80">{count}</span>
                    ) : null}
                  </button>
                );
              })}

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter("all");
                    setSearchQuery("");
                    setIncludeArchived(false);
                  }}
                  className="ml-auto font-mono text-2xs font-semibold text-foreground-muted hover:text-foreground"
                >
                  Reset filters
                </button>
              ) : null}
            </div>
          </div>

          {/* Row 4: Account Cards Grid */}
          {visibleAccounts.length === 0 ? (
            <EmptyState
              title="No matching accounts"
              description="Try clearing your search query or switching the account type filter."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setTypeFilter("all");
                    setSearchQuery("");
                    setIncludeArchived(false);
                  }}
                >
                  Show all accounts
                </Button>
              }
            />
          ) : (
            <AnimatedList className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleAccounts.map((account) => (
                <AnimatedListItem key={account.id}>
                  <AccountCard
                    account={account}
                    onRename={setRenaming}
                    onConfigureCycle={setConfiguring}
                    onArchive={setArchiving}
                  />
                </AnimatedListItem>
              ))}
            </AnimatedList>
          )}
        </>
      )}

      {/* Modals & Drawers */}
      {createOpen ? <CreateAccountDialog onClose={() => setCreateOpen(false)} /> : null}
      {renaming !== null ? (
        <RenameAccountDialog account={renaming} onClose={() => setRenaming(null)} />
      ) : null}
      {configuring !== null ? (
        <CardCycleDialog account={configuring} onClose={() => setConfiguring(null)} />
      ) : null}
      {archiving !== null ? (
        <ArchiveAccountDialog account={archiving} onClose={() => setArchiving(null)} />
      ) : null}
    </section>
  );
}
