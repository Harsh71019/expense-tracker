"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";
import type { ReactNode } from "react";

export type SegmentOption<T extends string> = Readonly<{
  value: T;
  label: string;
}>;

export type RubberSegmentProps<T extends string> = Readonly<{
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  role?: "group" | "tablist";
  size?: "sm" | "md" | "lg";
  className?: string;
}>;

/**
 * Tactile pill segmented control with a spring-animated sliding active thumb.
 */
export function RubberSegment<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  role = "group",
  size = "sm",
  className = ""
}: RubberSegmentProps<T>): ReactNode {
  const layoutId = useId();
  const reduced = useReducedMotion();
  const isTablist = role === "tablist";

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      className={[
        "inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-surface-muted/80 p-1 backdrop-blur-sm",
        className
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role={isTablist ? "tab" : undefined}
            aria-selected={isTablist ? active : undefined}
            aria-pressed={isTablist ? undefined : active}
            onClick={() => onChange(option.value)}
            className={[
              "relative z-0 shrink-0 rounded-full font-mono whitespace-nowrap font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              size === "sm"
                ? "min-h-9 px-3 py-1.5 text-2xs sm:min-h-8 sm:py-1"
                : size === "md"
                  ? "min-h-10 px-4 py-1.5 text-xs"
                  : "min-h-11 px-4 py-2 text-sm",
              active ? "text-foreground" : "text-foreground-muted hover:text-foreground"
            ].join(" ")}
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
            <span className="relative z-10">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
