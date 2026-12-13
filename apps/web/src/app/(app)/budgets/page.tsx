import type { ReactNode } from "react";

import { BudgetsPage } from "@/features/budgets";
import { getBudgetPage } from "@/features/budgets/server/get-budgets";
import { getBudgetsOverview } from "@/features/budgets/server/get-budgets-overview";
import { getCategories } from "@/features/categories/server/get-categories";

export default async function BudgetsRoute(): Promise<ReactNode> {
  const [overview, categories] = await Promise.all([getBudgetsOverview(), getCategories()]);
  const initialPage = overview === null ? await getBudgetPage() : null;
  return (
    <BudgetsPage initialPage={initialPage} initialOverview={overview} categories={categories} />
  );
}
