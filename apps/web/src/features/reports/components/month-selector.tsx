"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { monthLabel } from "../model/month";

type MonthSelectorProps = Readonly<{
  months: readonly string[];
  selected: string;
  canGoNext: boolean;
  onSelect: (month: string) => void;
  onPrev: () => void;
  onNext: () => void;
}>;

export function MonthSelector({
  months,
  selected,
  canGoNext,
  onSelect,
  onPrev,
  onNext
}: MonthSelectorProps): ReactNode {
  const selectedRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = selectedRef.current;
    if (el !== null && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ inline: "nearest", block: "nearest" });
    }
  }, [selected]);

  return (
    <div className="mb-6.5 flex items-center gap-2">
      <button
        type="button"
        onClick={onPrev}
        aria-label="Previous month"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-border bg-surface-elevated text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <div className="flex flex-1 gap-1.5 overflow-x-auto py-0.5">
        {months.map((month) => {
          const active = month === selected;
          return (
            <button
              key={month}
              ref={active ? selectedRef : undefined}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(month)}
              className={`min-h-11 shrink-0 rounded-[10px] border px-3.5 py-2.5 font-mono text-[13px] font-semibold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                active
                  ? "border-accent bg-accent-glow text-accent"
                  : "border-border bg-surface-elevated text-foreground-muted"
              }`}
            >
              {monthLabel(month, "short")}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onNext}
        disabled={!canGoNext}
        aria-label="Next month"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-border bg-surface-elevated text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:pointer-events-none disabled:opacity-40"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
