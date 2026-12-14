import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";

export default function CashflowForecastLoading(): ReactNode {
  return (
    <section aria-label="Loading cash-flow forecast" className="flex flex-col gap-6 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-9 w-40 rounded-full" />
        </div>
        <Skeleton className="h-9 w-36 rounded-full" />
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((slot) => (
          <Skeleton key={slot} className="h-28 w-full rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-44 w-full rounded-3xl" />
      <Skeleton className="h-80 w-full rounded-3xl" />
      <Skeleton className="h-56 w-full rounded-3xl" />
    </section>
  );
}
