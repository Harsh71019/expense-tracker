"use client";

import {
  formatMinor,
  type Receivable,
  type ReceivablePage,
  type ReceivableStatus,
  type ReceivableSummary,
  type ReceivablesOverview
} from "@treasury-ops/shared";
import { Landmark, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, CountUp, RubberSegment } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard, StatCardLabel, StatCardValue } from "@/components/ui/stat-card";

import { useReceivablesOverview, useReceivableSummary } from "../hooks/use-receivable-summary";
import { useReceivables } from "../hooks/use-receivables";
import { CreateReceivableSheet } from "./create-receivable-sheet";
import { ReceivableAgingPanel } from "./receivable-aging-panel";
import { ReceivableCard } from "./receivable-card";
import { ReceivableKpiStrip } from "./receivable-kpi-strip";
import { ReceivableRecoveryHero } from "./receivable-recovery-hero";
import { RecordRepaymentSheet } from "./record-repayment-sheet";

const STATUS_TABS = [
  { value: "active", label: "Active" },
  { value: "settled", label: "Settled" },
  { value: "all", label: "All" }
] as const;

function isValidStatusFilter(value: string | null): value is ReceivableStatus | "all" {
  return value === "active" || value === "settled" || value === "cancelled" || value === "all";
}

export function ReceivableManager({
  initialActive,
  initialSummary,
  initialOverview = null
}: Readonly<{
  initialActive: ReceivablePage;
  initialSummary: ReceivableSummary;
  initialOverview?: ReceivablesOverview | null;
}>): ReactNode {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const status: ReceivableStatus | "all" = isValidStatusFilter(statusParam)
    ? statusParam
    : "active";

  const query = { status, limit: 50 } as const;
  const receivables = useReceivables(query, status === "active" ? initialActive : undefined);
  const overviewQuery = useReceivablesOverview(initialOverview);
  const overview = overviewQuery.data ?? initialOverview;

  const [createOpen, setCreateOpen] = useState(false);
  const [repaying, setRepaying] = useState<Receivable | null>(null);
  const [selectedCounterparty, setSelectedCounterparty] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Fallback summary when overview is null (e.g. legacy tests)
  const summary = useReceivableSummary(initialSummary).data ?? initialSummary;

  const items = useMemo(() => {
    const raw = receivables.data?.items ?? [];
    const q = searchQuery.trim().toLowerCase();
    const selected = selectedCounterparty.trim().toLowerCase();
    return raw.filter((item) => {
      if (selected !== "" && item.counterpartyName.trim().toLowerCase() !== selected) {
        return false;
      }
      if (q !== "") {
        const nameMatch = item.counterpartyName.toLowerCase().includes(q);
        const noteMatch = (item.note ?? "").toLowerCase().includes(q);
        if (!nameMatch && !noteMatch) return false;
      }
      return true;
    });
  }, [receivables.data?.items, searchQuery, selectedCounterparty]);

  function setStatus(next: ReceivableStatus | "all"): void {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "active") {
      params.delete("status");
    } else {
      params.set("status", next);
    }
    const nextQueryString = params.toString();
    router.push(nextQueryString === "" ? "/debts-given" : `/debts-given?${nextQueryString}`);
  }

  const activeSegmentValue: "active" | "settled" | "all" =
    status === "settled"
      ? "settled"
      : status === "all" || status === "cancelled"
        ? "all"
        : "active";

  const hasFilters = selectedCounterparty !== "" || searchQuery.trim() !== "";

  return (
    <section className="flex flex-col gap-6 pt-2 animate-fade-in">
      {/* Compact Top Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Debt Given
          </h1>

          <RubberSegment
            options={STATUS_TABS}
            value={activeSegmentValue}
            onChange={setStatus}
            ariaLabel="Filter receivables by status"
            size="sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/assets"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            <Landmark className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Assets
          </Link>
          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Add debt</span>
          </Button>
        </div>
      </header>

      {/* 4 KPI Cards */}
      {overview !== null ? (
        <ReceivableKpiStrip summary={overview.summary} />
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <StatCard padding="sm" spotlightColor="var(--color-warning)">
            <StatCardLabel>Outstanding</StatCardLabel>
            <StatCardValue>
              <CountUp
                value={summary.totalOutstandingMinor}
                format={(v) => formatMinor(Math.round(v))}
              />
            </StatCardValue>
          </StatCard>
          <StatCard padding="sm" spotlightColor="var(--color-income)">
            <StatCardLabel>Returned</StatCardLabel>
            <StatCardValue>
              <CountUp
                value={summary.totalConfirmedRepaidMinor}
                format={(v) => formatMinor(Math.round(v))}
              />
            </StatCardValue>
          </StatCard>
          <StatCard padding="sm" spotlightColor="var(--color-accent)">
            <StatCardLabel>Active debts</StatCardLabel>
            <StatCardValue>
              <CountUp value={summary.activeCount} />
            </StatCardValue>
          </StatCard>
          <StatCard padding="sm" spotlightColor="var(--color-expense)">
            <StatCardLabel>Overdue</StatCardLabel>
            <StatCardValue className={summary.dueCount > 0 ? "text-expense" : ""}>
              <CountUp value={summary.dueCount} />
            </StatCardValue>
          </StatCard>
        </div>
      )}

      {/* Hero Recovery Progress Card + Per-Person Filter Chips */}
      {overview !== null ? (
        <ReceivableRecoveryHero
          summary={overview.summary}
          byCounterparty={overview.byCounterparty}
          selectedCounterparty={selectedCounterparty}
          onSelectCounterparty={setSelectedCounterparty}
        />
      ) : null}

      {/* Recharts Aging Distribution & Counterparty Breakdown */}
      {overview !== null ? (
        <ReceivableAgingPanel
          agingBuckets={overview.agingBuckets}
          byCounterparty={overview.byCounterparty}
        />
      ) : null}

      {/* Search Bar */}
      {(receivables.data?.items.length ?? 0) > 0 || hasFilters ? (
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
              placeholder="Search person or note…"
              aria-label="Search debts given"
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

          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSelectedCounterparty("");
                setSearchQuery("");
              }}
              className="font-mono text-2xs font-semibold text-foreground-muted hover:text-foreground"
            >
              Reset filters
            </button>
          ) : null}
        </div>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No matching debts" : "No debts here yet"}
          description={
            hasFilters
              ? "Clear your counterparty or search filter to see all receivables."
              : "Record money you've lent to someone to track its repayment here."
          }
          action={
            hasFilters ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSelectedCounterparty("");
                  setSearchQuery("");
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button type="button" onClick={() => setCreateOpen(true)}>
                Add debt
              </Button>
            )
          }
        />
      ) : (
        <AnimatedList className="grid gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((receivable, index) => (
            <AnimatedListItem key={receivable.id} index={index} className="h-full">
              <ReceivableCard
                receivable={receivable}
                {...(receivable.status === "active"
                  ? { onRepay: () => setRepaying(receivable) }
                  : {})}
              />
            </AnimatedListItem>
          ))}
        </AnimatedList>
      )}

      {createOpen ? <CreateReceivableSheet onClose={() => setCreateOpen(false)} /> : null}
      {repaying !== null ? (
        <RecordRepaymentSheet receivable={repaying} onClose={() => setRepaying(null)} />
      ) : null}
    </section>
  );
}
