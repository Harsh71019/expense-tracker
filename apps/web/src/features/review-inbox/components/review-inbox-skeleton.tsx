import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui";

export function ReviewInboxSkeleton(): ReactNode {
  return (
    <div
      data-testid="review-inbox-skeleton"
      className="space-y-4"
      aria-busy="true"
      aria-label="Loading review inbox items"
    >
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <Skeleton className="h-24 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-3xl" />
      </div>

      <div className="space-y-3 pt-2">
        <Skeleton className="h-32 w-full rounded-3xl" />
        <Skeleton className="h-32 w-full rounded-3xl" />
        <Skeleton className="h-32 w-full rounded-3xl" />
      </div>
    </div>
  );
}
