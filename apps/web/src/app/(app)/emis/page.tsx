import type { ReactNode } from "react";

import { PageShell } from "@/components/ui/page-shell";
import { EmiManager } from "@/features/emis";
import { getEmiPlans, getEmiSummary } from "@/features/emis/server/get-emis";

export default async function EmisPage(): Promise<ReactNode> {
  const [initialActive, initialSummary] = await Promise.all([
    getEmiPlans({ status: "active", limit: 50 }),
    getEmiSummary()
  ]);

  return (
    <PageShell width="wide">
      <EmiManager initialActive={initialActive} initialSummary={initialSummary} />
    </PageShell>
  );
}
