import type { ReactNode } from "react";

import { getBudgetPage } from "@/features/budgets/server/get-budgets";
import { CategoryManager } from "@/features/categories";
import { getCategories } from "@/features/categories/server/get-categories";
import { getCategoriesOverview } from "@/features/categories/server/get-categories-overview";
import { currentMonthInIndia } from "@/features/reports/model/month";
import { getMonthlyRollup } from "@/features/reports/server/get-monthly-rollup";

export default async function CategoriesPage(): Promise<ReactNode> {
  const currentMonth = currentMonthInIndia();
  const [overview, budgetPage] = await Promise.all([
    getCategoriesOverview(currentMonth),
    getBudgetPage(false, 100)
  ]);

  if (overview !== null) {
    return (
      <CategoryManager
        initialCategories={overview.categories}
        monthlyRollup={overview.rollup}
        budgets={budgetPage?.items ?? []}
        currentMonth={currentMonth}
        initialOverview={overview}
      />
    );
  }

  const [categories, monthlyRollup] = await Promise.all([
    getCategories(true),
    getMonthlyRollup(currentMonth)
  ]);

  return (
    <CategoryManager
      initialCategories={categories}
      monthlyRollup={monthlyRollup}
      budgets={budgetPage?.items ?? []}
      currentMonth={currentMonth}
      initialOverview={null}
    />
  );
}
