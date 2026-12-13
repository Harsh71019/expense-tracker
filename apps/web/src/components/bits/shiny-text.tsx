"use client";

import type { ReactNode } from "react";

export type ShinyTextProps = Readonly<{
  text: string;
  className?: string;
}>;

/**
 * Metallic sheen text sweep inspired by React Bits ShinyText.
 */
export function ShinyText({ text, className = "" }: ShinyTextProps): ReactNode {
  return (
    <span
      className={[
        "inline-block bg-clip-text text-transparent animate-shine-sweep motion-reduce:animate-none",
        className
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        backgroundImage:
          "linear-gradient(110deg, var(--color-foreground-muted) 32%, var(--color-foreground) 50%, var(--color-foreground-muted) 68%)",
        backgroundSize: "250% 100%"
      }}
    >
      {text}
    </span>
  );
}
