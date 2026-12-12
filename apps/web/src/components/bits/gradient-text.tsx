"use client";

import type { ReactNode } from "react";

export type GradientTextProps = Readonly<{
  children: ReactNode;
  colors?: readonly string[];
  className?: string;
}>;

/**
 * Smoothly animated multi-stop gradient text for brand marks and subtle highlights.
 */
export function GradientText({
  children,
  colors = ["#7aaeff", "#2dd4a0", "#b79cff", "#7aaeff"],
  className = ""
}: GradientTextProps): ReactNode {
  const stops = colors.join(", ");

  return (
    <span
      className={[
        "inline-block bg-clip-text text-transparent animate-gradient-shift motion-reduce:animate-none",
        className
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        backgroundImage: `linear-gradient(95deg, ${stops})`,
        backgroundSize: "240% 100%"
      }}
    >
      {children}
    </span>
  );
}
