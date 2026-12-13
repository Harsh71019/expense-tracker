"use client";

import { formatMinor, formatSignedCompactMinor, type Receivable } from "@treasury-ops/shared";
import { ArrowLeft, CalendarClock, CheckCircle2, HandCoins, Repeat } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { BlurText, BorderGlow, CountUp, SpotlightCard } from "@/components/bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { useReceivable } from "../hooks/use-receivable";
import {
  dueState,
  RECEIVABLE_STATUS_BADGE_VARIANT,
  RECEIVABLE_STATUS_LABEL
} from "../model/receivable-presentation";
import { CorrectReceivableDialog } from "./correct-receivable-dialog";
import { EditReceivableSheet } from "./edit-receivable-sheet";
import { ReceivableEventList } from "./receivable-event-list";
import { RecordRepaymentSheet } from "./record-repayment-sheet";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

export function ReceivableDetail({
  initialReceivable
}: Readonly<{ initialReceivable: Receivable }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const receivable =
    useReceivable(initialReceivable.id, initialReceivable).data ?? initialReceivable;
  const [repayOpen, setRepayOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);

  const due = dueState(receivable.dueAt, receivable.status);
  const active = receivable.status === "active";
  const principalBasis = receivable.outstandingMinor + receivable.confirmedRepaidMinor;
  const recoveredPct =
    principalBasis > 0
      ? Math.min(100, Math.round((receivable.confirmedRepaidMinor / principalBasis) * 100))
      : 0;

  return (
    <section className="flex flex-col gap-6 pt-2 animate-fade-in">
      {/* Compact Top Control Bar */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/debts-given"
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Debt Given
            </Link>
            <Badge variant={RECEIVABLE_STATUS_BADGE_VARIANT[receivable.status]}>
              {RECEIVABLE_STATUS_LABEL[receivable.status]}
            </Badge>
            {due === "overdue" ? <Badge variant="problem">Overdue</Badge> : null}
            {receivable.isMigrated ? <Badge variant="info">Imported from Assets</Badge> : null}
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            <BlurText text={receivable.counterpartyName} />
          </h1>
          <p className="text-xs text-foreground-muted">
            {receivable.isMigrated
              ? "Imported from Assets."
              : `Lent on ${dateFormatter.format(receivable.openedAt)}.`}
          </p>
        </div>

        {active ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCorrectOpen(true)}
            >
              Correct
            </Button>
            <Button type="button" size="sm" onClick={() => setRepayOpen(true)}>
              Record repayment
            </Button>
          </div>
        ) : null}
      </header>

      {/* Recovery Progress Hero */}
      <BorderGlow glowColor={due === "overdue" ? "var(--color-expense)" : "var(--color-chart-1)"}>
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
                Counterparty Balance
              </p>
              <p className="tnum mt-1.5 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {privacyMode ? (
                  "₹ ••••••"
                ) : (
                  <CountUp
                    value={receivable.outstandingMinor}
                    format={(value) => formatMinor(Math.round(value))}
                  />
                )}
              </p>
              <p className="mt-1 text-xs text-foreground-muted">remaining outstanding balance</p>
            </div>

            <div className="rounded-2xl border border-income/25 bg-income/10 px-4 py-2.5 text-right">
              <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-income uppercase">
                Recovery
              </p>
              <p className="tnum mt-0.5 text-lg font-bold text-foreground">{recoveredPct}%</p>
            </div>
          </div>

          {principalBasis > 0 ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-2xs text-foreground-muted">
                <span>
                  Returned{" "}
                  {privacyMode
                    ? "₹ ••••"
                    : formatSignedCompactMinor(receivable.confirmedRepaidMinor)}
                </span>
                <span>
                  Principal {privacyMode ? "₹ ••••" : formatSignedCompactMinor(principalBasis)}
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted/80 p-0.5">
                {recoveredPct > 0 ? (
                  <div
                    className="h-full rounded-full bg-income transition-all duration-300"
                    style={{ width: `${recoveredPct}%` }}
                  />
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </BorderGlow>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <SpotlightCard spotlightColor="var(--color-warning)" spotlightSize={260} className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Outstanding
            </span>
            <HandCoins className="h-4 w-4 text-warning" aria-hidden="true" />
          </div>
          <p className="tnum mt-2 text-xl font-bold text-foreground">
            {privacyMode ? "₹ ••••" : formatMinor(receivable.outstandingMinor)}
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-income)" spotlightSize={260} className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Returned
            </span>
            <CheckCircle2 className="h-4 w-4 text-income" aria-hidden="true" />
          </div>
          <p className="tnum mt-2 text-xl font-bold text-income">
            {privacyMode ? "₹ ••••" : formatMinor(receivable.confirmedRepaidMinor)}
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={260} className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Repayments
            </span>
            <Repeat className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="tnum mt-2 text-xl font-bold text-foreground">{receivable.repaymentCount}</p>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor={due === "overdue" ? "var(--color-expense)" : "var(--color-chart-3)"}
          spotlightSize={260}
          className="p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Due Date
            </span>
            <CalendarClock
              className={`h-4 w-4 ${due === "overdue" ? "text-expense" : "text-foreground-muted"}`}
              aria-hidden="true"
            />
          </div>
          <p
            className={`mt-2 text-xl font-bold ${
              due === "overdue" ? "text-expense" : "text-foreground"
            }`}
          >
            {receivable.dueAt === undefined ? "—" : dateFormatter.format(receivable.dueAt)}
          </p>
        </SpotlightCard>
      </div>

      {receivable.note === undefined ? null : (
        <div className="rounded-2xl border border-line bg-surface-muted/45 px-4 py-3 text-sm text-foreground-muted">
          <span className="font-semibold text-foreground">Note:</span> {receivable.note}
        </div>
      )}

      {/* Event Timeline Bento */}
      <SpotlightCard
        spotlightColor="var(--color-chart-1)"
        spotlightSize={420}
        className="p-5 sm:p-6"
      >
        <div className="mb-4">
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            Ledger Audit Trail
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">History</h2>
        </div>
        <ReceivableEventList receivableId={receivable.id} />
      </SpotlightCard>

      {repayOpen ? (
        <RecordRepaymentSheet receivable={receivable} onClose={() => setRepayOpen(false)} />
      ) : null}
      {editOpen ? (
        <EditReceivableSheet receivable={receivable} onClose={() => setEditOpen(false)} />
      ) : null}
      {correctOpen ? (
        <CorrectReceivableDialog receivable={receivable} onClose={() => setCorrectOpen(false)} />
      ) : null}
    </section>
  );
}
