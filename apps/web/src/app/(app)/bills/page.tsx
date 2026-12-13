import type { ReactNode } from "react";

import { getAccounts } from "@/features/accounts/server/get-accounts";
import { BillList } from "@/features/bills";
import { parseBillFilters, type BillSearchParams } from "@/features/bills/model/bill-filters";
import { getBillPage } from "@/features/bills/server/get-bill-page";
import { getBillsOverview } from "@/features/bills/server/get-bills-overview";

export default async function BillsPage({
  searchParams
}: Readonly<{ searchParams: Promise<BillSearchParams> }>): Promise<ReactNode> {
  const filters = parseBillFilters(await searchParams);
  const [initialPage, initialOverview, accounts] = await Promise.all([
    getBillPage(filters),
    getBillsOverview(),
    getAccounts()
  ]);
  return (
    <BillList
      initialPage={initialPage}
      initialOverview={initialOverview}
      filters={filters}
      accounts={accounts}
    />
  );
}
