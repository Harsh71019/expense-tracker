import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";

export default function RetirementLoading(): ReactNode {
  return (
    <div className="flex flex-col gap-6 pt-2">
      <div className="space-y-2">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-9 w-80" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="rounded-3xl border border-border bg-surface-elevated p-6">
        <Skeleton className="h-5 w-48" />
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="rounded-3xl border border-border bg-surface-elevated p-5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-4 h-8 w-32" />
            <Skeleton className="mt-3 h-3 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}
