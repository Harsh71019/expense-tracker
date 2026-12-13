import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PageShell } from "@/components/ui/page-shell";
import { TxnDetail } from "@/features/transactions";
import { getTxn } from "@/features/transactions/server/get-txn";

export default async function TransactionDetailPage({
  params
}: {
  params: Promise<{ transactionId: string }>;
}): Promise<ReactNode> {
  const { transactionId } = await params;
  const transaction = await getTxn(transactionId);
  if (transaction === null) notFound();
  return (
    <PageShell width="standard" className="animate-fade-in">
      <Breadcrumbs
        items={[{ label: "Transactions", href: "/transactions" }, { label: "Receipt & audit" }]}
      />
      <TxnDetail initialTransaction={transaction} />
    </PageShell>
  );
}
