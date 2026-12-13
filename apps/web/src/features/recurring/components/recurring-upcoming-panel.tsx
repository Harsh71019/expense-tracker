"use client";

import { formatMinor, type RecurringUpcomingItem } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { AnimatedList, AnimatedListItem, SpotlightCard } from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const DATE_FMT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

export function RecurringUpcomingPanel({
  upcoming
}: Readonly<{ upcoming: readonly RecurringUpcomingItem[] }>): ReactNode {
  const { privacyMode } = usePrivacy();

  if (upcoming.length === 0) {
    return (
      <EmptyState
        title="Nothing scheduled in the next 30 days"
        description="Active recurring rules with upcoming execution dates within the next 30 days will appear here in chronological order."
      />
    );
  }

  return (
    <AnimatedList className="space-y-3">
      {upcoming.map((item, index) => (
        <AnimatedListItem key={`${item.recurringRuleId}-${item.dueAt.toISOString()}`} index={index}>
          <SpotlightCard
            spotlightColor={item.type === "income" ? "var(--color-income)" : "var(--color-chart-1)"}
            className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-bold text-foreground">{item.description}</p>
                <Badge variant={item.daysUntil <= 3 ? "accent" : "info"}>
                  {item.daysUntil === 0
                    ? "Due today"
                    : item.daysUntil === 1
                      ? "Tomorrow"
                      : `In ${item.daysUntil} days`}
                </Badge>
                <Badge variant={item.autoPost ? "success" : "pending"}>
                  {item.autoPost ? "Auto-post" : "Confirm"}
                </Badge>
              </div>
              <p className="text-xs text-foreground-muted">
                {DATE_FMT.format(item.dueAt)}
                {item.accountName !== null ? ` · ${item.accountName}` : ""}
                {item.categoryName !== null ? ` · ${item.categoryName}` : ""}
              </p>
            </div>

            <p
              className={`tnum font-mono text-base font-bold ${
                item.type === "income" ? "text-income" : "text-expense"
              }`}
            >
              {privacyMode
                ? "₹ ••••••"
                : `${item.type === "income" ? "+" : "−"}${formatMinor(item.amountMinor)}`}
            </p>
          </SpotlightCard>
        </AnimatedListItem>
      ))}
    </AnimatedList>
  );
}
