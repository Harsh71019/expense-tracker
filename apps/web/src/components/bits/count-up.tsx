"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export type CountUpProps = Readonly<{
  value: number;
  format?: (value: number) => string;
  durationMs?: number;
  className?: string;
}>;

/**
 * Smooth ease-out numeric counter that accepts a custom formatter (e.g. formatMinor).
 * Falls back immediately to the target value when prefers-reduced-motion is set.
 */
export function CountUp({
  value,
  format = (n) => String(Math.round(n)),
  durationMs = 550,
  className
}: CountUpProps): ReactNode {
  const [display, setDisplay] = useState<number>(value);
  const previousRef = useRef<number>(value);

  useEffect(() => {
    const startValue = previousRef.current;
    previousRef.current = value;

    if (startValue === value) {
      setDisplay(value);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof requestAnimationFrame !== "function") {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number): void => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (value - startValue) * eased;
      setDisplay(progress >= 1 ? value : current);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [value, durationMs]);

  return <span className={className}>{format(display)}</span>;
}
