"use client";

import type { DashboardRange } from "@treasury-ops/shared";
import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";
import type { ReactNode } from "react";

const RANGES: readonly DashboardRange[] = ["1W", "1M", "6M", "12M"];

type RangeTabsProps = Readonly<{
  value: DashboardRange;
  onChange: (range: DashboardRange) => void;
  label: string;
}>;

export function RangeTabs({ value, onChange, label }: RangeTabsProps): ReactNode {
  const layoutId = useId();
  const reduced = useReducedMotion();

  return (
    <div
      className="inline-flex w-full gap-0.5 rounded-full border border-line bg-surface-muted/80 p-1 backdrop-blur-sm sm:w-auto"
      role="group"
      aria-label={label}
    >
      {RANGES.map((range) => {
        const active = value === range;
        return (
          <button
            key={range}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(range)}
            className={`relative z-0 min-h-11 flex-1 rounded-full px-3 py-1 font-mono text-2xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-8 sm:flex-none ${
              active ? "text-foreground" : "text-foreground-muted hover:text-foreground"
            }`}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 460, damping: 34, mass: 0.8 }
                }
                className="absolute inset-0 -z-10 rounded-full border border-line-strong bg-surface-elevated shadow-sm"
                aria-hidden="true"
              />
            ) : null}
            <span className="relative z-10">{range}</span>
          </button>
        );
      })}
    </div>
  );
}
