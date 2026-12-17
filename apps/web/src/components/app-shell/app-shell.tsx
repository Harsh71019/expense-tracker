"use client";

import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  ChevronLeft,
  Compass,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderKanban,
  HandCoins,
  Inbox,
  IndianRupee,
  Landmark,
  Layers,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Upload
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Aurora, LineSidebar, NotificationCenter, type LineSidebarGroup } from "@/components/bits";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { CommandPalette } from "@/components/ui/command-palette";
import { KeyboardShortcutsDialog } from "@/components/ui/keyboard-shortcuts-dialog";
import { CreateTxnSheet } from "@/features/transactions/components/create-txn-sheet";
import type { AuroraStops } from "@/lib/aurora";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import type { Theme } from "@/lib/theme";

import { APP_HUBS, hubForPathname } from "./sections";

const SIDEBAR_COMPACT_KEY = "treasury-ops-sidebar-compact";

const LINK_ICONS: Record<string, ReactNode> = {
  "/": <Compass className="h-4 w-4" />,
  "/lifetime": <Trophy className="h-4 w-4" />,
  "/insights": <Sparkles className="h-4 w-4" />,
  "/reports": <BarChart3 className="h-4 w-4" />,
  "/transactions": <Receipt className="h-4 w-4" />,
  "/accounts": <Landmark className="h-4 w-4" />,
  "/transfers": <ArrowLeftRight className="h-4 w-4" />,
  "/bills": <FileSpreadsheet className="h-4 w-4" />,
  "/emis": <CreditCard className="h-4 w-4" />,
  "/recurring": <Repeat className="h-4 w-4" />,
  "/debts-given": <HandCoins className="h-4 w-4" />,
  "/budgets": <PiggyBank className="h-4 w-4" />,
  "/goals": <Target className="h-4 w-4" />,
  "/retirement": <Sparkles className="h-4 w-4" />,
  "/cash-flow": <TrendingUp className="h-4 w-4" />,
  "/spending-warnings": <AlertTriangle className="h-4 w-4" />,
  "/safety": <ShieldCheck className="h-4 w-4" />,
  "/assets": <Briefcase className="h-4 w-4" />,
  "/portfolio-import": <Upload className="h-4 w-4" />,
  "/review": <Inbox className="h-4 w-4" />,
  "/imports": <Layers className="h-4 w-4" />,
  "/categories": <FolderKanban className="h-4 w-4" />,
  "/category-rules": <SlidersHorizontal className="h-4 w-4" />,
  "/export": <Download className="h-4 w-4" />,
  "/settings": <Settings className="h-4 w-4" />
};

const SIDEBAR_GROUPS: readonly LineSidebarGroup[] = APP_HUBS.map((hub) => ({
  id: hub.id,
  label: hub.label,
  accent: hub.accent,
  items: hub.subLinks.map((sub) => ({
    href: sub.href,
    label: sub.label,
    icon: LINK_ICONS[sub.href] ?? <Compass className="h-4 w-4" />
  }))
}));

export type AppShellProps = Readonly<{
  email: string;
  theme: Theme | null;
  auroraStops?: AuroraStops;
  children: ReactNode;
}>;

export function AppShell({ email, theme, auroraStops, children }: AppShellProps): ReactNode {
  const pathname = usePathname() ?? "/";
  const hub = hubForPathname(pathname);
  const { privacyMode, togglePrivacyMode } = usePrivacy();
  const [compact, setCompact] = useState(false);
  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [isLight, setIsLight] = useState(theme === "light");

  useEffect(() => {
    try {
      setCompact(window.localStorage.getItem(SIDEBAR_COMPACT_KEY) === "true");
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }, []);

  function toggleCompact(): void {
    setCompact((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_COMPACT_KEY, String(next));
      } catch {
        // Ignore storage quota/security errors
      }
      return next;
    });
  }

  useEffect(() => {
    const computeLight = (): boolean => {
      const attr = document.documentElement.getAttribute("data-theme");
      if (attr === "light") return true;
      if (attr === "dark") return false;
      return (
        typeof window.matchMedia === "function" &&
        !window.matchMedia("(prefers-color-scheme: dark)").matches
      );
    };

    setIsLight(computeLight());

    if (typeof MutationObserver !== "function") return undefined;
    const observer = new MutationObserver(() => {
      setIsLight(computeLight());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });
    return () => observer.disconnect();
  }, [theme]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      const isInput = activeTag === "input" || activeTag === "textarea" || activeTag === "select";

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setShowCommandPalette((prev) => !prev);
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        togglePrivacyMode();
      } else if (event.key === "?" && !isInput) {
        event.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePrivacyMode]);

  const PrivacyIcon = privacyMode ? EyeOff : Eye;

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip">
      {/* Ambient WebGL2 Aurora sky backdrop recolored per active hub */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 -z-10 h-[70vh] transition-opacity duration-500 ${
          isLight ? "opacity-25" : "opacity-60"
        }`}
        aria-hidden="true"
      >
        <Aurora
          colorStops={auroraStops ?? hub.aurora}
          amplitude={0.9}
          blend={0.6}
          speed={0.5}
          lightMode={isLight}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, transparent 0%, color-mix(in srgb, var(--color-surface) 40%, transparent) 55%, var(--color-surface) 100%)"
          }}
        />
      </div>

      <div className="min-h-dvh w-full md:flex">
        {/* Floating translucent React Bits Line Sidebar (desktop) */}
        <aside
          className={`glass-card hidden shrink-0 flex-col rounded-3xl shadow-2xl transition-[width] duration-300 ease-out motion-reduce:transition-none md:sticky md:top-4 md:my-4 md:ml-4 md:flex md:h-[calc(100dvh-2rem)] md:self-start ${
            compact ? "w-[72px] p-2.5" : "w-[260px] p-3.5"
          }`}
        >
          {/* Brand + Collapse */}
          <div
            className={`flex items-center gap-2 ${compact ? "flex-col" : "justify-between px-1"}`}
          >
            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface-elevated text-accent shadow-sm">
                <IndianRupee className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </span>
              {compact ? null : (
                <span className="whitespace-nowrap text-[13px] font-semibold tracking-[0.08em] text-foreground uppercase">
                  treasury.ops
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleCompact}
              aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
              title={compact ? "Expand sidebar" : "Collapse sidebar"}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line bg-surface-muted/60 text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ChevronLeft
                className={`h-3.5 w-3.5 transition-transform duration-200 ${compact ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Quick Add + Search */}
          <div className={`mt-4 flex gap-2 ${compact ? "flex-col items-center" : ""}`}>
            <button
              type="button"
              onClick={() => setShowCreateSheet(true)}
              title="Add transaction"
              aria-label="Add transaction"
              className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-accent font-semibold text-accent-foreground shadow-glow transition-transform duration-150 hover:bg-accent-strong active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                compact ? "h-10 w-10" : "h-10 flex-1 px-3 text-xs"
              }`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {compact ? null : <span>Add transaction</span>}
            </button>

            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              aria-label="Open command palette"
              title="Search or jump (⌘K)"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-line bg-surface-muted/50 text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Line Sidebar navigation */}
          <div className="custom-scrollbar -mx-1 mt-4 min-h-0 flex-1 overflow-y-auto px-1">
            <LineSidebar groups={SIDEBAR_GROUPS} activeHref={pathname} compact={compact} />
          </div>

          {/* Footer controls */}
          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
            <Link
              href="/settings"
              title={email}
              className={`flex items-center gap-2 rounded-xl border border-line bg-surface-muted/35 text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground ${
                compact ? "mx-auto h-9 w-9 justify-center" : "px-3 py-2"
              }`}
            >
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent/15 font-mono text-[10px] font-bold text-accent">
                {(email.split("@")[0] ?? "?").slice(0, 1).toUpperCase()}
              </span>
              {compact ? null : <span className="truncate font-mono text-2xs">{email}</span>}
            </Link>
          </div>
        </aside>

        {/* Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact mobile top bar */}
          <header className="flex items-center justify-between gap-2 px-3 pt-4 min-[360px]:px-4 md:hidden">
            <Link
              href="/"
              className="inline-flex min-h-10 min-w-0 flex-1 items-center gap-1.5 py-1 min-[360px]:gap-2"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-line-strong bg-surface-elevated text-accent min-[360px]:h-7 min-[360px]:w-7 min-[360px]:rounded-xl">
                <IndianRupee className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
              </span>
              <span className="truncate text-[10px] font-semibold tracking-[0.04em] text-foreground uppercase min-[360px]:text-xs min-[360px]:tracking-[0.14em]">
                treasury.ops
              </span>
            </Link>

            <div className="flex shrink-0 items-center gap-1 min-[360px]:gap-1.5">
              <NotificationCenter />
              <button
                type="button"
                onClick={() => setShowCommandPalette(true)}
                aria-label="Open command palette"
                className="glass-card grid h-10 w-10 place-items-center rounded-full text-foreground-muted"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={togglePrivacyMode}
                aria-label={privacyMode ? "Show amounts" : "Hide amounts"}
                aria-pressed={privacyMode}
                className="glass-card grid h-10 w-10 place-items-center rounded-full text-foreground-muted"
              >
                <PrivacyIcon className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setShowCreateSheet(true)}
                aria-label="Add transaction"
                className="grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-foreground shadow-glow"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Desktop top-right utility bar */}
          <div className="hidden items-center justify-end gap-2 px-4 pt-4 sm:px-6 md:flex lg:px-8 xl:px-10">
            <NotificationCenter />
            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-label={privacyMode ? "Show amounts" : "Hide amounts"}
              aria-pressed={privacyMode}
              title={privacyMode ? "Show amounts (⌘P)" : "Hide amounts (⌘P)"}
              className="glass-card inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-medium text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <PrivacyIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{privacyMode ? "Hidden" : "Visible"}</span>
            </button>
          </div>

          <main
            id="main-content"
            tabIndex={-1}
            className="app-main-mobile-padding w-full flex-1 px-4 pt-5 sm:px-6 md:pt-2 lg:px-8 xl:px-10 outline-none"
          >
            {children}
          </main>
        </div>
      </div>

      <MobileBottomNav />

      {showCreateSheet ? <CreateTxnSheet onClose={() => setShowCreateSheet(false)} /> : null}
      <CommandPalette
        open={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        onOpenCreateTxn={() => setShowCreateSheet(true)}
      />
      <KeyboardShortcutsDialog open={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </div>
  );
}
