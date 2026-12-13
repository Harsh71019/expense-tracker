"use client";

import {
  formatMinor,
  type ReceivablePage,
  type ReceivableStatus,
  type ReceivableSummary
} from "@treasury-ops/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";

import { AnimatedList, AnimatedListItem, CountUp } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatCardLabel, StatCardValue } from "@/components/ui/stat-card";

import { useReceivableSummary } from "../hooks/use-receivable-summary";
import { useReceivables } from "../hooks/use-receivables";
import { CreateReceivableSheet } from "./create-receivable-sheet";
import { ReceivableCard } from "./receivable-card";

const STATUS_TABS: readonly (ReceivableStatus | "all")[] = ["active", "settled", "all"];

const STATUS_TAB_LABEL: Record<ReceivableStatus | "all", string> = {
  active: "Active",
  settled: "Settled",
  cancelled: "Cancelled",
  all: "All"
};

function isValidStatusFilter(value: string | null): value is ReceivableStatus | "all" {
  return value === "active" || value === "settled" || value === "cancelled" || value === "all";
}

export function ReceivableManager({
  initialActive,
  initialSummary
}: Readonly<{ initialActive: ReceivablePage; initialSummary: ReceivableSummary }>): ReactNode {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const status: ReceivableStatus | "all" = isValidStatusFilter(statusParam)
    ? statusParam
    : "active";

  const query = { status, limit: 50 } as const;
  const receivables = useReceivables(query, status === "active" ? initialActive : undefined);
  const items = receivables.data?.items ?? [];

  const [createOpen, setCreateOpen] = useState(false);

  // Summary cards reflect ALL of the user's receivables via a dedicated
  // backend aggregate, not just `items` (the current page/filter) --
  // otherwise a user with more receivables than one page would see
  // undercounted totals.
  const summary = useReceivableSummary(initialSummary).data ?? initialSummary;
  const totalOutstandingMinor = summary.totalOutstandingMinor;
  const totalReturnedMinor = summary.totalConfirmedRepaidMinor;
  const activeCount = summary.activeCount;
  const dueCount = summary.dueCount;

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

  return (
    <section className="space-y-4.5">
      <PageHeader
        eyebrow="Net worth / debt given"
        title="Debt Given"
        description="Money you've lent to other people, tracked separately from your assets."
        action={
          <Button type="button" className="w-full sm:w-auto" onClick={() => setCreateOpen(true)}>
            <span className="mr-1 text-base leading-none">+</span> Add debt
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatCard padding="sm" spotlightColor="var(--color-warning)">
          <StatCardLabel>Outstanding</StatCardLabel>
          <StatCardValue>
            <CountUp value={totalOutstandingMinor} format={(v) => formatMinor(Math.round(v))} />
          </StatCardValue>
        </StatCard>
        <StatCard padding="sm" spotlightColor="var(--color-income)">
          <StatCardLabel>Returned</StatCardLabel>
          <StatCardValue>
            <CountUp value={totalReturnedMinor} format={(v) => formatMinor(Math.round(v))} />
          </StatCardValue>
        </StatCard>
        <StatCard padding="sm" spotlightColor="var(--color-accent)">
          <StatCardLabel>Active debts</StatCardLabel>
          <StatCardValue>
            <CountUp value={activeCount} />
          </StatCardValue>
        </StatCard>
        <StatCard padding="sm" spotlightColor="var(--color-expense)">
          <StatCardLabel>Overdue</StatCardLabel>
          {dueCount > 0 ? (
            <StatCardValue className="text-expense">
              <CountUp value={dueCount} />
            </StatCardValue>
          ) : (
            <StatCardValue>
              <CountUp value={dueCount} />
            </StatCardValue>
          )}
        </StatCard>
      </div>

      <div className="inline-flex items-center gap-1 overflow-x-auto rounded-full border border-line bg-surface-muted/45 p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={status === tab}
            onClick={() => setStatus(tab)}
            className={`inline-flex min-h-9 shrink-0 items-center rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              status === tab
                ? "bg-surface-elevated text-accent shadow-xs"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            {STATUS_TAB_LABEL[tab]}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No debts here yet"
          description="Record money you've lent to someone to track its repayment here."
          action={
            <Button type="button" onClick={() => setCreateOpen(true)}>
              Add debt
            </Button>
          }
        />
      ) : (
        <AnimatedList className="grid gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((receivable, index) => (
            <AnimatedListItem key={receivable.id} index={index} className="h-full">
              <ReceivableCard receivable={receivable} />
            </AnimatedListItem>
          ))}
        </AnimatedList>
      )}

      {createOpen ? <CreateReceivableSheet onClose={() => setCreateOpen(false)} /> : null}
    </section>
  );
}
