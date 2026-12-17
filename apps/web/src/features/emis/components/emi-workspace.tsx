"use client";

import type { EmiOverview, EmiPlanStatus } from "@treasury-ops/shared";
import { CreditCard, Plus, Receipt, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, RubberSegment } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

import { useEmiOverview } from "../hooks/use-emis";
import { CreateEmiPlanSheet } from "./create-emi-plan-sheet";
import { EmiAnalyticsPanel } from "./emi-analytics-panel";
import { EmiKpiStrip } from "./emi-kpi-strip";
import { EmiLiabilityHero } from "./emi-liability-hero";
import { EmiPlanCard } from "./emi-plan-card";

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" }
] as const;

const SORT_OPTIONS = [
  { value: "remaining", label: "Remaining" },
  { value: "monthly", label: "Next due" },
  { value: "progress", label: "Progress" },
  { value: "name", label: "Name" }
] as const;

type StatusFilter = EmiPlanStatus | "all";
type SortMode = (typeof SORT_OPTIONS)[number]["value"];

export type EmiWorkspaceProps = Readonly<{
  initialOverview: EmiOverview | null;
}>;

export function EmiWorkspace({ initialOverview }: EmiWorkspaceProps): ReactNode {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("all");
  const [sortMode, setSortMode] = useState<SortMode>("remaining");
  const [searchQuery, setSearchQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const overviewQuery = useEmiOverview(initialOverview);
  const overview = overviewQuery.data ?? initialOverview;

  const plans = useMemo(() => overview?.plans ?? [], [overview]);
  const summary = overview?.summary ?? null;
  const byAccount = useMemo(() => overview?.byAccount ?? [], [overview]);
  const monthlySchedule = useMemo(() => overview?.monthlySchedule ?? [], [overview]);

  const visiblePlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = plans.filter((plan) => {
      if (statusFilter !== "all" && plan.status !== statusFilter) return false;
      if (selectedAccountId !== "all" && plan.accountId !== selectedAccountId) return false;
      if (q !== "") {
        const nameMatch = plan.name.toLowerCase().includes(q);
        const merchantMatch = (plan.merchantName ?? "").toLowerCase().includes(q);
        const cardMatch = (plan.accountName ?? "").toLowerCase().includes(q);
        if (!nameMatch && !merchantMatch && !cardMatch) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === "remaining") {
        return b.remainingPrincipalMinor - a.remainingPrincipalMinor;
      }
      if (sortMode === "monthly") {
        const aDue = a.nextExpectedInstallment?.expectedTotalMinor ?? 0;
        const bDue = b.nextExpectedInstallment?.expectedTotalMinor ?? 0;
        return bDue - aDue;
      }
      if (sortMode === "progress") {
        const aPct =
          a.totalInstallments > 0 ? a.observedInstallmentsCount / a.totalInstallments : 0;
        const bPct =
          b.totalInstallments > 0 ? b.observedInstallmentsCount / b.totalInstallments : 0;
        return bPct - aPct;
      }
      return a.name.localeCompare(b.name);
    });
  }, [plans, searchQuery, selectedAccountId, sortMode, statusFilter]);

  const hasAnyPlans = plans.length > 0;
  const hasActiveFilters =
    statusFilter !== "active" || selectedAccountId !== "all" || searchQuery.trim() !== "";

  return (
    <section className="flex flex-col gap-6 pt-2 animate-fade-in">
      {/* Compact Top Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            EMI Plans
          </h1>

          <RubberSegment
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Filter EMI plans by status"
            size="sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/bills"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            <Receipt className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Card bills
          </Link>
          <Link
            href="/accounts"
            className="hidden items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground sm:inline-flex"
          >
            <CreditCard className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
            Accounts
          </Link>
          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>New EMI plan</span>
          </Button>
        </div>
      </header>

      {overview === null ? (
        overviewQuery.isError ? (
          <EmptyState
            title="Could not load EMI overview"
            description="The EMI overview endpoint did not respond. Retry in a moment or verify the API server is running."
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
      ) : !hasAnyPlans ? (
        <EmptyState
          title="No EMI plans tracked yet"
          description="Track credit card EMIs alongside your ledger without double-counting liabilities. Link a purchase, conversion credit, and monthly principal & interest installments."
          action={
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add EMI plan</span>
            </Button>
          }
        />
      ) : (
        <>
          {/* Row 0: 4 Accountability KPI Cards */}
          {summary !== null ? <EmiKpiStrip summary={summary} /> : null}

          {/* Row 1: Credit Card EMI Liability Hero + Per-Card Filter Chips */}
          {summary !== null ? (
            <EmiLiabilityHero
              summary={summary}
              byAccount={byAccount}
              selectedAccountId={selectedAccountId}
              onSelectAccount={setSelectedAccountId}
            />
          ) : null}

          {/* Row 2: 12-Month Payoff Runoff & Card Concentration Analytics */}
          <EmiAnalyticsPanel monthlySchedule={monthlySchedule} byAccount={byAccount} />

          {/* Row 3: Search & Sort Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-panel p-4 backdrop-blur-md">
            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-foreground-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search plan, merchant, or card…"
                aria-label="Search EMI plans"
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
                  ariaLabel="Sort EMI plans"
                  size="sm"
                />
              </div>

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("active");
                    setSelectedAccountId("all");
                    setSearchQuery("");
                  }}
                  className="font-mono text-2xs font-semibold text-foreground-muted hover:text-foreground"
                >
                  Reset filters
                </button>
              ) : null}
            </div>
          </div>

          {/* Row 4: EMI Plan Bento Grid */}
          {visiblePlans.length === 0 ? (
            <EmptyState
              title={`No matching ${statusFilter === "all" ? "" : `${statusFilter} `}EMI plans`}
              description="Try clearing your search query, choosing another card, or switching status tabs."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setStatusFilter("all");
                    setSelectedAccountId("all");
                    setSearchQuery("");
                  }}
                >
                  Show all plans
                </Button>
              }
            />
          ) : (
            <AnimatedList className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visiblePlans.map((plan) => (
                <AnimatedListItem key={plan.id}>
                  <EmiPlanCard plan={plan} />
                </AnimatedListItem>
              ))}
            </AnimatedList>
          )}
        </>
      )}

      <CreateEmiPlanSheet open={createOpen} onClose={() => setCreateOpen(false)} />
    </section>
  );
}
