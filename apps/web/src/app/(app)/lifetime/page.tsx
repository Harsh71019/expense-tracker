import type { ReactNode } from "react";

import { getLifetimeStats, LifetimeOverview } from "@/features/lifetime";

export default async function LifetimePage(): Promise<ReactNode> {
  const initialData = await getLifetimeStats();
  return <LifetimeOverview initialData={initialData} />;
}
