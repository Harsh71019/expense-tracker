import type { ReactNode } from "react";

import { PageShell } from "@/components/ui/page-shell";
import {
  parseTransactionFilters,
  TxnList,
  type TransactionSearchParams
} from "@/features/transactions";
import { getTxnPage } from "@/features/transactions/server/get-txn-page";
import { getTransactionOverview } from "@/features/transactions/server/get-transaction-overview";
import { getPendingTransactions } from "@/features/pending-transactions/server/get-pending-transactions";

export default async function TransactionsPage({
  searchParams
}: Readonly<{ searchParams: Promise<TransactionSearchParams> }>): Promise<ReactNode> {
  const filters = parseTransactionFilters(await searchParams);
  const [firstPage, overview, pendingTransactions] = await Promise.all([
    getTxnPage(filters),
    getTransactionOverview("30d"),
    getPendingTransactions()
  ]);
  return (
    <PageShell width="wide">
      <TxnList
        filters={filters}
        initialPage={firstPage}
        initialOverview={overview}
        initialPendingTransactions={pendingTransactions}
      />
    </PageShell>
  );
}
