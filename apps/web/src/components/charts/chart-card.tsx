"use client";

import { useState } from "react";
import type { ReactNode } from "react";

import { RubberSegment, SpotlightCard } from "@/components/bits";

export type ChartCardProps = Readonly<{
  title: string;
  eyebrow?: string;
  subtitle?: ReactNode;
  controls?: ReactNode;
  legend?: ReactNode;
  table?: ReactNode;
  spotlightColor?: string;
  className?: string;
  children: ReactNode;
}>;

const VIEW_OPTIONS = [
  { value: "chart", label: "Chart" },
  { value: "table", label: "Table" }
] as const;

type ChartView = (typeof VIEW_OPTIONS)[number]["value"];

/**
 * Translucent glass chart container modeled after commute-tracker's ChartCard.
 * Supports optional range/filter controls, legend row, and a built-in Chart/Table switcher.
 */
export function ChartCard({
  title,
  eyebrow,
  subtitle,
  controls,
  legend,
  table,
  spotlightColor = "var(--color-chart-1)",
  className = "",
  children
}: ChartCardProps): ReactNode {
  const [view, setView] = useState<ChartView>("chart");

  return (
    <SpotlightCard
      spotlightColor={spotlightColor}
      spotlightSize={420}
      hoverable={true}
      className={["flex flex-col p-5 sm:p-6", className].filter(Boolean).join(" ")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[200px] flex-1">
          {eyebrow !== undefined ? (
            <p className="mb-1 font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
              {eyebrow}
            </p>
          ) : null}
          <h2 className="text-lg font-bold tracking-tight text-foreground">{title}</h2>
          {subtitle !== undefined ? (
            <p className="mt-0.5 text-sm text-foreground-muted">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {controls}
          {table !== undefined ? (
            <RubberSegment
              options={VIEW_OPTIONS}
              value={view}
              onChange={setView}
              ariaLabel={`${title} view`}
              role="tablist"
              size="sm"
            />
          ) : null}
        </div>
      </div>

      {legend !== undefined && view === "chart" ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">{legend}</div>
      ) : null}

      <div className="mt-4 flex flex-1 flex-col">{view === "chart" ? children : table}</div>
    </SpotlightCard>
  );
}
