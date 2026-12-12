import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { PageShell } from "@/components/ui/page-shell";
import { EmiPlanDetail } from "@/features/emis";
import { getEmiPlanDetail } from "@/features/emis/server/get-emis";

export default async function EmiDetailPage({
  params
}: Readonly<{ params: Promise<{ emiId: string }> }>): Promise<ReactNode> {
  const { emiId } = await params;
  const detail = await getEmiPlanDetail(emiId);
  if (detail === null) notFound();

  return (
    <PageShell width="standard">
      <EmiPlanDetail initialDetail={detail} />
    </PageShell>
  );
}
