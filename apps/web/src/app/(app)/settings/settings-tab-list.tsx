"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useId, type KeyboardEvent, type ReactNode } from "react";

import { SETTINGS_TABS, settingsTabHref } from "./settings-tabs";
import type { SettingsTab } from "./settings-tabs";

function destinationIndex(key: string, currentIndex: number): number | null {
  if (key === "Home") {
    return 0;
  }
  if (key === "End") {
    return SETTINGS_TABS.length - 1;
  }
  if (key === "ArrowRight") {
    return (currentIndex + 1) % SETTINGS_TABS.length;
  }
  if (key === "ArrowLeft") {
    return (currentIndex - 1 + SETTINGS_TABS.length) % SETTINGS_TABS.length;
  }
  return null;
}

export function SettingsTabList({ activeTab }: Readonly<{ activeTab: SettingsTab }>): ReactNode {
  const layoutId = useId();
  const reduced = useReducedMotion();

  function moveFocus(event: KeyboardEvent<HTMLAnchorElement>, currentIndex: number): void {
    const nextIndex = destinationIndex(event.key, currentIndex);
    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLAnchorElement>('[role="tab"]');
    tabs?.item(nextIndex)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Settings sections"
      className="flex w-full flex-wrap items-center gap-1 rounded-2xl border border-line bg-surface-muted/80 p-1.5 backdrop-blur-sm md:inline-flex md:w-auto md:max-w-full md:flex-nowrap md:gap-0.5 md:overflow-x-auto md:rounded-full md:p-1"
    >
      {SETTINGS_TABS.map((tab, index) => {
        const active = tab.id === activeTab;
        return (
          <Link
            key={tab.id}
            id={`settings-tab-${tab.id}`}
            href={settingsTabHref(tab.id)}
            role="tab"
            aria-selected={active}
            aria-controls={`settings-panel-${tab.id}`}
            tabIndex={active ? 0 : -1}
            scroll={false}
            onKeyDown={(event) => moveFocus(event, index)}
            className={`relative z-0 inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 py-2 font-mono text-xs font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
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
            <span className="relative z-10">{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
