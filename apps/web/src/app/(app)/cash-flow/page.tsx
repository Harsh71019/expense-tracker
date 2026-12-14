import type { ReactNode } from "react";

import { CashflowWorkspace } from "@/features/cashflow-forecast/components/cashflow-workspace";
import { parseHorizon } from "@/features/cashflow-forecast/model/cashflow-view";
import { getCashflowOverview } from "@/features/cashflow-forecast/server/get-cashflow-overview";

export default async function CashflowForecastRoute({
  searchParams
}: Readonly<{ searchParams: Promise<{ days?: string | string[] }> }>): Promise<ReactNode> {
  const params = await searchParams;
  const days = parseHorizon(params.days);
  const overview = await getCashflowOverview(days);
  return <CashflowWorkspace initialDays={days} initialOverview={overview} />;
}
