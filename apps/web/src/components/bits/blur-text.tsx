"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export type BlurTextProps = Readonly<{
  text: string;
  className?: string;
  delay?: number;
}>;

/**
 * Subtle blur-to-crisp entrance for hero titles.
 * Renders plain text immediately when prefers-reduced-motion is enabled.
 */
export function BlurText({ text, className = "", delay = 0 }: BlurTextProps): ReactNode {
  const reduced = useReducedMotion();

  if (reduced) {
    return <span className={className}>{text}</span>;
  }

  return (
    <motion.span
      initial={{ opacity: 0, filter: "blur(6px)", y: 6 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: 0.36, delay, ease: [0.16, 1, 0.3, 1] }}
      className={["inline-block", className].filter(Boolean).join(" ")}
    >
      {text}
    </motion.span>
  );
}
