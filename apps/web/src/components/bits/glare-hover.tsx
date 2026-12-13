"use client";

import type { ReactNode } from "react";

export type GlareHoverProps = Readonly<{
  children: ReactNode;
  className?: string;
  glareColor?: string;
}>;

/**
 * React Bits-inspired GlareHover surface: a subtle diagonal sheen sweeps across
 * the card on pointer hover while keeping content sharp and accessible.
 */
export function GlareHover({
  children,
  className = "",
  glareColor = "rgba(255, 255, 255, 0.14)"
}: GlareHoverProps): ReactNode {
  return (
    <div
      className={[
        "group relative overflow-hidden rounded-2xl border border-line bg-surface-elevated/80 transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg",
        className
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-y-8 -left-1/2 w-1/2 -skew-x-12 opacity-0 transition-all duration-700 ease-out group-hover:left-[120%] group-hover:opacity-100 motion-reduce:hidden"
        style={{
          background: `linear-gradient(90deg, transparent, ${glareColor}, transparent)`
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
