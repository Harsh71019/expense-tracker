"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";

export type BlurTextProps = Readonly<{
  text: string;
  className?: string;
  delay?: number;
}>;

/**
 * Subtle blur-to-crisp entrance for hero titles.
 * Renders immediately without transform/blur animation when prefers-reduced-motion is enabled.
 */
export function BlurText({ text, className = "", delay = 0 }: BlurTextProps): ReactNode {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const shouldReduce = mounted && reduced === true;

  return (
    <motion.span
      initial={shouldReduce ? false : { opacity: 0, filter: "blur(6px)", y: 6 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={
        shouldReduce ? { duration: 0 } : { duration: 0.36, delay, ease: [0.16, 1, 0.3, 1] }
      }
      className={["inline-block", className].filter(Boolean).join(" ")}
    >
      {text}
    </motion.span>
  );
}
