import type { ReactNode } from "react";

import {
  getSpendingWarnings,
  getSpendingWarningsOverview,
  parseSpendingWarningFilters,
  SpendingWarningsPage,
  type SpendingWarningSearchParams
} from "@/features/spending-warnings";

export default async function SpendingWarningsRoute({
  searchParams
}: Readonly<{ searchParams: Promise<SpendingWarningSearchParams> }>): Promise<ReactNode> {
  const filters = parseSpendingWarningFilters(await searchParams);
  const [initialPage, initialOverview] = await Promise.all([
    getSpendingWarnings(filters),
    getSpendingWarningsOverview()
  ]);
  return (
    <SpendingWarningsPage
      filters={filters}
      initialPage={initialPage}
      initialOverview={initialOverview}
    />
  );
}
