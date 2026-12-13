"use client";

import { formatMinor, type Receivable } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Money } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import {
  dueState,
  RECEIVABLE_STATUS_BADGE_VARIANT,
  RECEIVABLE_STATUS_LABEL
} from "../model/receivable-presentation";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

export function ReceivableCard({
  receivable,
  onRepay
}: Readonly<{
  receivable: Receivable;
  onRepay?: () => void;
}>): ReactNode {
  const { privacyMode } = usePrivacy();
  const due = dueState(receivable.dueAt, receivable.status);
  const basis = receivable.outstandingMinor + receivable.confirmedRepaidMinor;
  const recoveredPct =
    basis > 0 ? Math.min(100, Math.round((receivable.confirmedRepaidMinor / basis) * 100)) : 0;

  return (
    <SpotlightCard
      spotlightColor={due === "overdue" ? "var(--color-expense)" : "var(--color-accent)"}
      className="flex h-full flex-col justify-between p-5 sm:p-6"
    >
      <Link
        href={`/debts-given/${receivable.id}`}
        className="flex min-w-0 flex-1 flex-col gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold tracking-tight text-foreground">
              {receivable.counterpartyName}
            </p>
            <p className="mt-0.5 text-xs text-foreground-muted">
              Lent {dateFormatter.format(receivable.openedAt)}
            </p>
          </div>
          <Badge variant={RECEIVABLE_STATUS_BADGE_VARIANT[receivable.status]}>
            {RECEIVABLE_STATUS_LABEL[receivable.status]}
          </Badge>
        </div>

        <div>
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Outstanding
          </p>
          <Money minor={receivable.outstandingMinor} size="lg" />
        </div>

        {basis > 0 ? (
          <div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-income"
                style={{ width: `${recoveredPct}%` }}
              />
            </div>
            <p className="mt-1 font-mono text-2xs text-foreground-muted">
              {recoveredPct}% recovered ·{" "}
              {privacyMode ? "₹ ••••" : formatMinor(receivable.confirmedRepaidMinor)} returned
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5 text-2xs font-medium text-foreground-muted">
          <span>
            {receivable.repaymentCount} repayment{receivable.repaymentCount === 1 ? "" : "s"}
          </span>
          {due === "overdue" ? (
            <span className="rounded-full border border-expense/30 bg-expense/10 px-2 py-0.5 font-bold text-expense uppercase tracking-wide">
              Overdue
            </span>
          ) : due === "upcoming" && receivable.dueAt !== undefined ? (
            <span>· Due {dateFormatter.format(receivable.dueAt)}</span>
          ) : null}
          {receivable.isMigrated ? (
            <span className="rounded-full border border-line bg-surface-muted/45 px-2 py-0.5 font-semibold uppercase tracking-wide">
              Imported from Assets
            </span>
          ) : null}
        </div>
      </Link>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
        <Link
          href={`/debts-given/${receivable.id}`}
          className="text-xs font-semibold text-accent hover:text-accent-strong"
        >
          Open details →
        </Link>
        {onRepay !== undefined && receivable.status === "active" ? (
          <Button type="button" size="sm" variant="secondary" onClick={onRepay}>
            Record repayment
          </Button>
        ) : null}
      </div>
    </SpotlightCard>
  );
}
