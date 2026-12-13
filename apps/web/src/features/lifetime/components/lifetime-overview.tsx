"use client";

import type { LifetimeStats } from "@treasury-ops/shared";
import { ArrowLeft, CalendarRange } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BlurText } from "@/components/bits";

import { useLifetimeStats } from "../hooks/use-lifetime-stats";
import { HallOfFameBento } from "./hall-of-fame-bento";
import { IncomeFreelanceBento } from "./income-freelance-bento";
import { LifetimeHeroCards } from "./lifetime-hero-cards";
import { SalaryProgressionPanel } from "./salary-progression-panel";
import { YearlyJourneyPanel } from "./yearly-journey-panel";

function formatSpanRange(first: Date | null, last: Date | null): string {
  if (first === null || last === null) return "No transactions yet";
  const fmt = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  });
  return `${fmt.format(first)} – ${fmt.format(last)}`;
}

export type LifetimeOverviewProps = Readonly<{
  initialData: LifetimeStats | null;
}>;

export function LifetimeOverview({ initialData }: LifetimeOverviewProps): ReactNode {
  const query = useLifetimeStats(initialData);
  const stats = query.data ?? initialData;

  return (
    <section className="flex flex-col gap-6 pt-2">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
            All-Time Chronicle
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            <BlurText text="Lifetime money story" />
          </h1>
          <p className="text-sm text-foreground-muted">
            Everything earned, saved, invested, freelanced, and progressed across your full history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stats !== null ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/50 px-3 py-1.5 font-mono text-2xs text-foreground-muted">
              <CalendarRange className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>{formatSpanRange(stats.span.firstTxnAt, stats.span.lastTxnAt)}</span>
            </div>
          ) : null}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface-elevated px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Dashboard
          </Link>
        </div>
      </header>

      {stats === null ? (
        <div className="glass-card grid min-h-[240px] place-items-center rounded-3xl p-8 text-center">
          <div>
            <p className="text-base font-semibold text-foreground">
              Unable to load lifetime statistics right now
            </p>
            <p className="mt-1 text-sm text-foreground-muted">
              Refresh the page or check that the API service is running.
            </p>
          </div>
        </div>
      ) : stats.span.totalTransactions === 0 ? (
        <div className="glass-card grid min-h-[240px] place-items-center rounded-3xl p-8 text-center">
          <div>
            <p className="text-base font-semibold text-foreground">No historical ledger yet</p>
            <p className="mt-1 text-sm text-foreground-muted">
              Import past bank statements or log transactions to unlock your lifetime stats.
            </p>
            <Link
              href="/imports"
              className="mt-4 inline-flex items-center rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
            >
              Import statements
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Row 1: 4 Lifetime Hero KPI Cards */}
          <LifetimeHeroCards stats={stats} />

          {/* Row 2: Salary Progression Curve */}
          <SalaryProgressionPanel progression={stats.salaryProgression} />

          {/* Row 3: Year-by-Year Financial Journey */}
          <YearlyJourneyPanel yearly={stats.yearly} />

          {/* Row 4: Income Sources Mix + Freelance Spotlight */}
          <IncomeFreelanceBento
            incomeStreams={stats.incomeStreams}
            freelance={stats.freelance}
            passiveMinor={stats.totals.passiveMinor}
          />

          {/* Row 5: All-Time Top Categories + Records & Habits */}
          <HallOfFameBento
            topCategories={stats.topCategories}
            mostFrequentCategories={stats.mostFrequentCategories}
            records={stats.records}
          />
        </>
      )}
    </section>
  );
}
