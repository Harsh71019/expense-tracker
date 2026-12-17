"use client";

import type { ProfileActivityPage } from "@treasury-ops/shared";
import { Activity } from "lucide-react";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";

import { useProfileActivity } from "../hooks/use-profile-activity";
import {
  formatActivityAction,
  formatIstDateTime,
  PROFILE_ACTIVITY_PAGE_SIZE
} from "../model/formatters";

export function RecentActivityCard({
  initialPage
}: Readonly<{ initialPage: ProfileActivityPage | null }>): ReactNode {
  const activity = useProfileActivity(initialPage, PROFILE_ACTIVITY_PAGE_SIZE);
  const items = activity.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <SpotlightCard as="section" hoverable={false} className="flex h-full flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Audit trail
          </p>
          <h2 className="mt-1 text-base font-bold tracking-tight text-foreground">
            Recent account activity
          </h2>
        </div>
        <Activity className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-foreground-muted">
          No audit activity recorded yet. Ledger mutations and profile updates will appear here.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/35 px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {formatActivityAction(item.action)}
                </p>
                <p className="truncate font-mono text-2xs text-foreground-muted">{item.action}</p>
              </div>
              <time
                dateTime={item.at.toISOString()}
                className="tnum shrink-0 font-mono text-2xs text-foreground-muted"
              >
                {formatIstDateTime(item.at)}
              </time>
            </li>
          ))}
        </ul>
      )}

      {activity.hasNextPage ? (
        <div className="mt-auto pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={activity.isFetchingNextPage}
            onClick={() => void activity.fetchNextPage()}
          >
            {activity.isFetchingNextPage ? "Loading more…" : "Load more activity"}
          </Button>
        </div>
      ) : null}
    </SpotlightCard>
  );
}
