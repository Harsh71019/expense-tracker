"use client";

import type {
  Account,
  BillDetail,
  BillPage,
  BillPaymentStatus,
  BillsOverview,
  CreditCardBill,
  ListBillsQuery
} from "@treasury-ops/shared";
import { Calculator, CreditCard } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, RubberSegment } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

import { useBills, useBillsOverview } from "../hooks/use-bills";
import { serializeBillFilters } from "../model/bill-filters";
import { BillCard } from "./bill-card";
import { BillFilters } from "./bill-filters";
import { BillKpiStrip } from "./bill-kpi-strip";
import { BillUtilizationHero } from "./bill-utilization-hero";
import { BillsAnalyticsPanel } from "./bills-analytics-panel";
import { PayBillSheet } from "./pay-bill-sheet";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "unpaid", label: "Unpaid" },
  { value: "partial", label: "Part-paid" },
  { value: "paid", label: "Paid" }
] as const;

type StatusTab = (typeof STATUS_TABS)[number]["value"];

function toQuickPayDetail(bill: CreditCardBill, account: Account): BillDetail {
  return {
    bill,
    account,
    reconciliation: {
      stats: { total: 0, matched: 0, missing: 0, ambiguous: 0, acknowledged: 0 },
      unresolved: 0,
      canReconcile: false,
      extraTransactions: []
    }
  };
}

export function BillList({
  initialPage,
  initialOverview = null,
  filters,
  accounts
}: Readonly<{
  initialPage: BillPage;
  initialOverview?: BillsOverview | null;
  filters: ListBillsQuery;
  accounts: Account[];
}>): ReactNode {
  const router = useRouter();
  const [payingBill, setPayingBill] = useState<{ bill: CreditCardBill; account: Account } | null>(
    null
  );

  const query = useBills(filters, initialPage);
  const overviewQuery = useBillsOverview(initialOverview);
  const overview = overviewQuery.data ?? initialOverview;

  const bills = query.data?.pages.flatMap((page) => page.items) ?? initialPage.items;
  const cards = accounts.filter((account) => account.type === "credit_card" && !account.isArchived);

  const activeStatusTab: StatusTab = filters.paymentStatus ?? "all";

  function navigatePatch(patch: Partial<ListBillsQuery>): void {
    const next = { ...filters, ...patch, cursor: undefined };
    const serialized = serializeBillFilters(next);
    router.push(serialized.length === 0 ? "/bills" : `/bills?${serialized}`);
  }

  function handleStatusTabChange(nextTab: StatusTab): void {
    const paymentStatus: BillPaymentStatus | undefined = nextTab === "all" ? undefined : nextTab;
    navigatePatch({ paymentStatus });
  }

  return (
    <section className="flex flex-col gap-6 pt-2 animate-fade-in">
      {/* Compact Top Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Credit card bills
          </h1>

          <RubberSegment
            options={STATUS_TABS}
            value={activeStatusTab}
            onChange={handleStatusTabChange}
            ariaLabel="Filter bills by payment status"
            size="sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/emis"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            <Calculator className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            EMI plans
          </Link>
          <Link
            href="/accounts"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            <CreditCard className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
            Accounts
          </Link>
        </div>
      </header>

      {/* 4 Accountability KPI Cards */}
      {overview !== null ? <BillKpiStrip summary={overview.summary} /> : null}

      {/* Card Utilization Hero with Per-Card Filter Chips */}
      {overview !== null && overview.cards.length > 0 ? (
        <BillUtilizationHero
          summary={overview.summary}
          cards={overview.cards}
          selectedAccountId={filters.accountId}
          onSelectCard={(accountId) => navigatePatch({ accountId })}
        />
      ) : null}

      {/* 6-Month Bill Trend & Per-Card Exposure Analytics */}
      {overview !== null ? (
        <BillsAnalyticsPanel monthlyTrend={overview.monthlyTrend} cards={overview.cards} />
      ) : null}

      <BillFilters filters={filters} cards={cards} />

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
            {bills.map((bill, index) => {
              const cardAccount = accounts.find((account) => account.id === bill.accountId);
              return (
                <AnimatedListItem key={bill.id} index={index} className="h-full">
                  <BillCard
                    bill={bill}
                    account={cardAccount}
                    {...(cardAccount !== undefined &&
                    bill.reconciliationStatus === "reconciled" &&
                    bill.paymentStatus !== "paid" &&
                    bill.remainingMinor > 0
                      ? { onPay: () => setPayingBill({ bill, account: cardAccount }) }
                      : {})}
                  />
                </AnimatedListItem>
              );
            })}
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

      {payingBill !== null ? (
        <PayBillSheet
          detail={toQuickPayDetail(payingBill.bill, payingBill.account)}
          accounts={accounts}
          onClose={() => setPayingBill(null)}
        />
      ) : null}
    </section>
  );
}
