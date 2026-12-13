"use client";

import {
  formatSignedCompactMinor,
  type RecentActivityItem,
  type RecurringForecast
} from "@treasury-ops/shared";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, RubberSegment, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const TABS = [
  { value: "recent", label: "Recent" },
  { value: "upcoming", label: "Upcoming" }
] as const;

type ActivityTab = (typeof TABS)[number]["value"];

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

type ActivityCommitmentsPanelProps = Readonly<{
  recent: readonly RecentActivityItem[];
  recurring: RecurringForecast;
}>;

export function ActivityCommitmentsPanel({
  recent,
  recurring
}: ActivityCommitmentsPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [tab, setTab] = useState<ActivityTab>("recent");

  const fmt = (minor: number): string => (privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor));

  return (
    <SpotlightCard spotlightColor="var(--color-chart-2)" spotlightSize={420} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            Ledger Feed
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {tab === "recent" ? "Recent activity" : "Upcoming recurring"}
          </h2>
        </div>

        <RubberSegment
          options={TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="Activity feed tab"
          size="sm"
        />
      </div>

      {tab === "recent" ? (
        <div className="mt-4">
          {recent.length === 0 ? (
            <p className="py-8 text-center text-sm text-foreground-muted">
              No transactions posted yet.
            </p>
          ) : (
            <AnimatedList className="flex flex-col gap-1.5">
              {recent.slice(0, 7).map((item, idx) => (
                <AnimatedListItem key={item.id} index={idx}>
                  <Link
                    href="/transactions"
                    className="flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 transition-colors hover:border-line hover:bg-surface-muted/45"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.description}
                      </p>
                      <p className="truncate text-xs text-foreground-muted">
                        {item.accountName} · {formatShortDate(item.occurredAt)}
                      </p>
                    </div>
                    <span
                      className={`tnum shrink-0 font-mono text-sm font-semibold ${
                        item.type === "income" ? "text-income" : "text-foreground"
                      }`}
                    >
                      {item.type === "income" ? "+" : "-"}
                      {fmt(item.amountMinor)}
                    </span>
                  </Link>
                </AnimatedListItem>
              ))}
            </AnimatedList>
          )}

          <div className="mt-3 flex justify-end border-t border-line pt-3">
            <Link
              href="/transactions"
              className="text-xs font-semibold text-accent hover:underline"
            >
              Open full ledger →
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <div className="mb-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-line bg-surface-muted/35 px-3 py-2">
              <p className="font-mono text-2xs text-foreground-muted uppercase">Scheduled out</p>
              <p className="tnum font-mono text-sm font-bold text-expense">
                {fmt(recurring.outMinor)}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface-muted/35 px-3 py-2">
              <p className="font-mono text-2xs text-foreground-muted uppercase">Scheduled in</p>
              <p className="tnum font-mono text-sm font-bold text-income">
                {fmt(recurring.inMinor)}
              </p>
            </div>
          </div>

          {recurring.upcoming.length === 0 ? (
            <p className="py-6 text-center text-sm text-foreground-muted">
              No upcoming recurring entries in this window.
            </p>
          ) : (
            <AnimatedList className="flex flex-col gap-1.5">
              {recurring.upcoming.slice(0, 6).map((item, idx) => (
                <AnimatedListItem
                  key={`${item.ruleId}-${item.nextRunAt.toISOString()}`}
                  index={idx}
                >
                  <Link
                    href="/recurring"
                    className="flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 transition-colors hover:border-line hover:bg-surface-muted/45"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                      <p className="text-xs text-foreground-muted">
                        Due {formatShortDate(item.nextRunAt)}
                      </p>
                    </div>
                    <span
                      className={`tnum shrink-0 font-mono text-sm font-semibold ${
                        item.type === "income" ? "text-income" : "text-warning"
                      }`}
                    >
                      {item.type === "income" ? "+" : "-"}
                      {fmt(item.amountMinor)}
                    </span>
                  </Link>
                </AnimatedListItem>
              ))}
            </AnimatedList>
          )}
        </div>
      )}
    </SpotlightCard>
  );
}
