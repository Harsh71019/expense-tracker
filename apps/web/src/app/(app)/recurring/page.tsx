import type { ReactNode } from "react";

import { getRecurringOverview, RecurringManager } from "@/features/recurring";

export default async function RecurringPage(): Promise<ReactNode> {
  const initialOverview = await getRecurringOverview();
  return <RecurringManager initialOverview={initialOverview} />;
}
