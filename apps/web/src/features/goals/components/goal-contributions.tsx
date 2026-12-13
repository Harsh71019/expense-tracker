"use client";

import type { ListTransactionsQuery, TransactionPage } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Money } from "@/components/ui/money";
import { useTxnList } from "@/features/transactions";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

type GoalContributionsProps = Readonly<{
  filters: ListTransactionsQuery;
  initialPage: TransactionPage;
}>;

export function GoalContributions({ filters, initialPage }: GoalContributionsProps): ReactNode {
  const list = useTxnList(filters, initialPage);
  const transactions = (list.data?.pages ?? [initialPage]).flatMap((page) => page.items);

  return (
    <SpotlightCard
      as="section"
      spotlightColor="var(--color-income)"
      spotlightSize={420}
      className="p-5 sm:p-6"
    >
      <div>
        <p className="font-mono text-2xs font-bold tracking-[0.2em] text-accent uppercase">
          Ledger evidence
        </p>
        <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">Contributions</h2>
      </div>
      {transactions.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-line bg-surface-muted/45 p-4 text-sm text-foreground-muted">
          No matching ledger entries yet.
        </p>
      ) : (
        <div className="mt-4 divide-y divide-line">
          {transactions.map((transaction) => (
            <Link
              key={transaction.id}
              href={`/transactions/${transaction.id}`}
              className="flex items-center justify-between gap-4 py-3 transition-colors hover:text-accent"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {transaction.description}
                </span>
                <span className="tnum mt-0.5 block font-mono text-2xs text-foreground-muted">
                  {dateFormatter.format(transaction.occurredAt)}
                </span>
              </span>
              <Money
                minor={transaction.amountMinor}
                variant={transaction.type}
                signed
                size="sm"
                className="shrink-0"
              />
            </Link>
          ))}
        </div>
      )}
      {list.hasNextPage ? (
        <div className="mt-4 flex justify-center">
          <Button
            type="button"
            variant="secondary"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {list.isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </div>
      ) : null}
    </SpotlightCard>
  );
}
