"use client";

import type { Account, BillPage, ListBillsQuery } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { AnimatedList, AnimatedListItem, CountUp } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatCardLabel } from "@/components/ui/stat-card";

import { useBills } from "../hooks/use-bills";
import { dueLabel } from "../model/bill-presentation";
import { BillCard } from "./bill-card";
import { BillFilters } from "./bill-filters";

export function BillList({
  initialPage,
  filters,
  accounts
}: Readonly<{
  initialPage: BillPage;
  filters: ListBillsQuery;
  accounts: Account[];
}>): ReactNode {
  const query = useBills(filters, initialPage);
  const bills = query.data?.pages.flatMap((page) => page.items) ?? initialPage.items;
  const cards = accounts.filter((account) => account.type === "credit_card" && !account.isArchived);
  const outstanding = bills.reduce((sum, bill) => sum + bill.remainingMinor, 0);
  const actionCount = bills.filter(
    (bill) => bill.reconciliationStatus === "awaiting_statement"
  ).length;
  const nextDue = [...bills]
    .filter((bill) => bill.paymentStatus !== "paid")
    .sort((left, right) => left.dueDate.getTime() - right.dueDate.getTime())[0];

  return (
    <section className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Money / Credit cards"
        title="Credit card bills"
        description="Statement reconciliations, outstanding balances, and due dates."
      />

      <BillFilters filters={filters} cards={cards} />

      {bills.length === 0 ? null : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard spotlightColor="var(--color-expense)" padding="md">
            <StatCardLabel>Outstanding · shown bills</StatCardLabel>
            <div className="mt-2">
              <Money minor={outstanding} size="lg" />
            </div>
          </StatCard>
          <StatCard spotlightColor="var(--color-warning)" padding="md">
            <StatCardLabel>Next due</StatCardLabel>
            <p className="mt-2 text-lg font-semibold text-foreground">
              {nextDue === undefined ? "Nothing due" : dueLabel(nextDue)}
            </p>
          </StatCard>
          <StatCard spotlightColor="var(--color-accent)" padding="md">
            <StatCardLabel>Needs review · shown bills</StatCardLabel>
            <p className="tnum mt-2 font-mono text-2xl font-bold text-foreground">
              <CountUp value={actionCount} />
            </p>
          </StatCard>
        </div>
      )}

      {query.isError ? (
        <div role="alert" className="rounded-xl border border-expense/30 bg-expense/10 p-4">
          <p className="font-semibold text-expense">Could not refresh bills</p>
          <p className="mt-1 text-sm text-foreground-muted">{query.error.message}</p>
        </div>
      ) : null}

      {cards.length === 0 ? (
        <EmptyState
          title="No credit cards configured"
          description="Create a credit-card account and set its statement and due days to start generating bills."
        />
      ) : bills.length === 0 ? (
        <EmptyState
          title="No generated bills yet"
          description="Your first bill appears after the configured statement date. Existing card activity stays in the ledger."
        />
      ) : (
        <>
          <AnimatedList className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {bills.map((bill, index) => (
              <AnimatedListItem key={bill.id} index={index} className="h-full">
                <BillCard
                  bill={bill}
                  account={accounts.find((account) => account.id === bill.accountId)}
                />
              </AnimatedListItem>
            ))}
          </AnimatedList>
          {query.hasNextPage ? (
            <div className="flex justify-center">
              <Button
                className="w-full sm:w-auto"
                type="button"
                variant="secondary"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
