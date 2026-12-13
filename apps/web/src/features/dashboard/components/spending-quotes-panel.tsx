"use client";

import {
  formatSignedCompactMinor,
  type SpendingQuoteCategory,
  type SpendingQuotesResponse
} from "@treasury-ops/shared";
import { ArrowRight, ChevronLeft, ChevronRight, Lightbulb, Quote, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type CategoryFilter = "all" | SpendingQuoteCategory;

const CATEGORY_LABELS: Record<SpendingQuoteCategory, string> = {
  impulse_control: "Impulse control",
  mindset: "Mindset",
  compounding: "Compounding",
  lifestyle_creep: "Lifestyle creep",
  opportunity_cost: "Opportunity cost",
  budgeting: "Budgeting"
};

const FILTER_OPTIONS: readonly { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "impulse_control", label: "Impulse" },
  { value: "compounding", label: "Compounding" },
  { value: "budgeting", label: "Budgeting" },
  { value: "lifestyle_creep", label: "Lifestyle" }
];

export type SpendingQuotesPanelProps = Readonly<{
  data: SpendingQuotesResponse;
}>;

export function SpendingQuotesPanel({ data }: SpendingQuotesPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [index, setIndex] = useState(0);

  const filteredQuotes =
    filter === "all" ? data.quotes : data.quotes.filter((item) => item.category === filter);
  const pool = filteredQuotes.length > 0 ? filteredQuotes : data.quotes;
  const activeQuote = pool[index % pool.length] ?? data.featured;
  const activePosition = (index % pool.length) + 1;

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  function selectFilter(next: CategoryFilter): void {
    setFilter(next);
    setIndex(0);
  }

  function stepQuote(delta: number): void {
    setIndex((current) => (current + delta + pool.length) % pool.length);
  }

  return (
    <SpotlightCard
      spotlightColor="var(--color-accent)"
      spotlightSize={420}
      className="flex flex-col gap-4 p-5 sm:p-6"
    >
      {/* Top Row: Eyebrow + Category Filters + Next/Prev */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
            <Quote className="h-3.5 w-3.5" aria-hidden="true" />
            Spending Discipline · Daily Quote
          </span>
          <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs font-medium text-foreground-muted">
            {CATEGORY_LABELS[activeQuote.category]}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="hidden flex-wrap items-center gap-1 sm:flex"
            role="group"
            aria-label="Filter quote category"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => selectFilter(option.value)}
                  aria-pressed={active}
                  className={`rounded-full px-2.5 py-1 text-2xs font-semibold transition-colors ${
                    active
                      ? "bg-accent text-accent-foreground"
                      : "border border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted/50 px-1.5 py-0.5">
            <button
              type="button"
              onClick={() => stepQuote(-1)}
              aria-label="Previous spending quote"
              className="grid h-6 w-6 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="tnum min-w-[38px] text-center font-mono text-2xs text-foreground-muted">
              {activePosition}/{pool.length}
            </span>
            <button
              type="button"
              onClick={() => stepQuote(1)}
              aria-label="Next spending quote"
              className="grid h-6 w-6 place-items-center rounded-full text-foreground-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Split: Quote + Action Tip on left, Compounding Bridge on right */}
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr] lg:items-stretch">
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-line/70 bg-surface-muted/35 p-4 sm:p-5">
          <blockquote className="text-base leading-relaxed font-semibold tracking-tight text-foreground sm:text-lg">
            “{activeQuote.quote}”
          </blockquote>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <cite className="font-mono text-xs font-semibold not-italic text-accent">
              — {activeQuote.author}
            </cite>
            <span className="font-mono text-2xs text-foreground-muted">
              {activeQuote.estimatedMonthlyImpactNote}
            </span>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-line/60 bg-surface-elevated/60 px-3.5 py-2.5 text-xs text-foreground-muted">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <p>
              <span className="font-semibold text-foreground">Action today: </span>
              {activeQuote.actionTip}
            </p>
          </div>
        </div>

        {/* Personalized compounding impact + link to Retirement Planner */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-line/70 bg-surface-elevated/55 p-4 sm:p-5">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-2xs font-semibold tracking-[0.14em] text-income uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Why Every Cut Matters
            </p>
            <p className="mt-2 text-xs text-foreground-muted">
              {data.context.topDrainCategory !== null && data.context.topDrainMinor > 0 ? (
                <>
                  Trimming 10% from{" "}
                  <strong className="font-semibold text-foreground">
                    {data.context.topDrainCategory}
                  </strong>{" "}
                  ({fmtCompact(data.context.sampleMonthlyCutMinor)}/mo) invested at 12% p.a. grows
                  to:
                </>
              ) : (
                <>
                  Redirecting{" "}
                  <strong className="font-semibold text-foreground">
                    {fmtCompact(data.context.sampleMonthlyCutMinor)}/mo
                  </strong>{" "}
                  of impulse spend at 12% p.a. grows to:
                </>
              )}
            </p>
            <p className="tnum mt-2 text-2xl font-bold tracking-tight text-income sm:text-3xl">
              {fmtCompact(data.context.sampleTenYearCorpusMinor)}
            </p>
            <p className="mt-0.5 font-mono text-2xs text-foreground-muted">
              projected 10-year corpus (illustrative)
            </p>
          </div>

          <Link
            href="/retirement"
            className="inline-flex items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent-glow px-3.5 py-2.5 text-xs font-semibold text-accent transition-colors hover:border-accent hover:bg-accent hover:text-accent-foreground"
          >
            <span>Plan salary → corpus &amp; retirement</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </SpotlightCard>
  );
}
