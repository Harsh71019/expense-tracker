import { Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";

import { toggleTheme } from "../../../lib/theme-actions";
import type { Theme } from "../../../lib/theme";

export function ThemeToggle({
  current,
  compact = false
}: Readonly<{ current: Theme | null; compact?: boolean }>): ReactNode {
  const isDark = current !== "light";
  const label = isDark ? "Switch to light" : "Switch to dark";
  const shortLabel = isDark ? "Light" : "Dark";
  const Icon = isDark ? Sun : Moon;

  return (
    <form action={toggleTheme} className={compact ? "shrink-0" : "min-w-0 flex-1"}>
      <button
        type="submit"
        aria-label={label}
        title={label}
        className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface-muted/45 text-xs font-medium text-foreground-muted transition-colors duration-150 hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          compact ? "h-11 w-11 px-0" : "h-10 w-full px-3"
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {compact ? (
          <span className="sr-only">{label}</span>
        ) : (
          <span className="hidden sm:inline">{shortLabel}</span>
        )}
      </button>
    </form>
  );
}
