"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useId } from "react";
import type { ReactNode } from "react";

export type GooeyNavItem = Readonly<{
  id: string;
  label: string;
  href: string;
  icon?: ReactNode;
  accentColor?: string;
}>;

export type GooeyNavProps = Readonly<{
  items: readonly GooeyNavItem[];
  activeId: string;
  ariaLabel?: string;
  className?: string;
}>;

/**
 * Floating pill navigation bar with a spring-animated active capsule and soft accent glow.
 */
export function GooeyNav({
  items,
  activeId,
  ariaLabel = "Primary sections",
  className = ""
}: GooeyNavProps): ReactNode {
  const pillId = useId();
  const reduced = useReducedMotion();

  return (
    <nav
      aria-label={ariaLabel}
      className={["glass-card inline-flex items-center gap-0.5 rounded-full p-1", className]
        .filter(Boolean)
        .join(" ")}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={[
              "relative z-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-4 sm:text-[13px]",
              active ? "text-foreground" : "text-foreground-muted hover:text-foreground"
            ].join(" ")}
          >
            {active ? (
              <motion.span
                layoutId={pillId}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 420, damping: 32, mass: 0.78 }
                }
                className="absolute inset-0 -z-10 rounded-full border border-line-strong bg-surface-elevated shadow-sm"
                {...(item.accentColor !== undefined
                  ? {
                      style: {
                        boxShadow: `0 0 20px color-mix(in srgb, ${item.accentColor} 28%, transparent)`
                      }
                    }
                  : {})}
                aria-hidden="true"
              />
            ) : null}
            {item.icon !== undefined ? (
              <span
                className="shrink-0"
                style={
                  active && item.accentColor !== undefined ? { color: item.accentColor } : undefined
                }
                aria-hidden="true"
              >
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
