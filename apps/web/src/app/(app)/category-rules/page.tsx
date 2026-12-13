import type { ReactNode } from "react";

import { CategoryRuleManager } from "@/features/category-rules";
import { getCategoryRules } from "@/features/category-rules/server/get-category-rules";
import { getCategoryRulesOverview } from "@/features/category-rules/server/get-category-rules-overview";

export default async function CategoryRulesPage(): Promise<ReactNode> {
  const overview = await getCategoryRulesOverview();
  const initialRules = overview !== null ? overview.rules : await getCategoryRules();
  return <CategoryRuleManager initialRules={initialRules} initialOverview={overview} />;
}
