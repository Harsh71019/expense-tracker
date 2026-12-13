import type { RecentActivityItem } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { AnimatedList, AnimatedListItem, SpotlightCard } from "@/components/bits";
import { EmptyState } from "@/components/ui/empty-state";
import { Money } from "@/components/ui/money";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  timeZone: "Asia/Kolkata"
});

type RecentActivityPanelProps = Readonly<{ items: RecentActivityItem[] }>;

export function RecentActivityPanel({ items }: RecentActivityPanelProps): ReactNode {
  return (
    <SpotlightCard spotlightColor="var(--color-chart-2)" spotlightSize={420} className="p-6">
      <h2 className="mb-4 text-base font-bold tracking-tight text-foreground">Recent activity</h2>
      {items.length === 0 ? (
        <EmptyState title="No transactions yet" description="Log your first one from Quick add." />
      ) : (
        <AnimatedList className="flex flex-col gap-1">
          {items.map((item, index) => {
            const isIncome = item.type === "income";
            return (
              <AnimatedListItem key={item.id} index={index}>
                <div className="flex items-center gap-3 rounded-2xl border border-transparent px-3 py-2 transition-colors duration-150 hover:border-line hover:bg-surface-muted/45">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${isIncome ? "bg-income" : "bg-foreground-muted"}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {item.description}
                    </p>
                    <p className="mt-0.5 font-mono text-2xs text-foreground-muted">
                      {item.accountName} · {dateFormatter.format(item.occurredAt)}
                    </p>
                  </div>
                  <Money
                    minor={item.amountMinor}
                    variant={isIncome ? "income" : "expense"}
                    signed
                    size="sm"
                  />
                </div>
              </AnimatedListItem>
            );
          })}
        </AnimatedList>
      )}
    </SpotlightCard>
  );
}
