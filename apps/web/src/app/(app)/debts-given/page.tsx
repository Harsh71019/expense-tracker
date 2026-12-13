import type { ReactNode } from "react";

import { ReceivableManager } from "@/features/receivables";
import {
  getReceivables,
  getReceivablesOverview,
  getReceivableSummary
} from "@/features/receivables/server/get-receivables";

export default async function DebtsGivenPage(): Promise<ReactNode> {
  const [initialActive, initialSummary, initialOverview] = await Promise.all([
    getReceivables({ status: "active", limit: 50 }),
    getReceivableSummary(),
    getReceivablesOverview()
  ]);
  return (
    <ReceivableManager
      initialActive={initialActive}
      initialSummary={initialSummary}
      initialOverview={initialOverview}
    />
  );
}
