import Link from "next/link";
import type { ReactNode } from "react";

import { mainNavItems, type NavItem } from "@/components/app-nav";
import { APP_HUBS, hubForPathname } from "@/components/app-shell/sections";
import { BorderGlow, SpotlightCard } from "@/components/bits";

const HUB_DESCRIPTIONS: Record<string, string> = {
  overview: "Dashboards, financial intelligence, and period reporting.",
  money: "Daily cash flows, accounts, transfers, cards, EMIs, and receivables.",
  plan: "Monthly envelopes, targets, future forecasts, patterns, and emergency buffer.",
  wealth: "Tracked holdings, net worth allocation, and CAS portfolio ingestion.",
  tools: "Review queue, rules engine, imports, exports, and system settings."
};

const SUPPLEMENTAL_HUB_ITEMS: readonly NavItem[] = [
  { href: "/portfolio-import", label: "Portfolio import", icon: "⇪" },
  { href: "/onboarding", label: "Readiness diagnostic", icon: "◎" }
];

export default function MorePage(): ReactNode {
  const allItems: readonly NavItem[] = [...mainNavItems, ...SUPPLEMENTAL_HUB_ITEMS];
  const seen = new Set<string>();
  const uniqueItems = allItems.filter((item) => {
    if (seen.has(item.href)) return false;
    seen.add(item.href);
    return true;
  });

  const grouped = APP_HUBS.map((hub) => ({
    hub,
    items: uniqueItems.filter((item) => hubForPathname(item.href).id === hub.id)
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <BorderGlow glowColor="var(--color-accent)">
        <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.18em] text-accent uppercase">
              Workspace directory
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">More</h1>
            <p className="mt-1 text-sm text-foreground-muted">
              Every section of TreasuryOps, grouped by workspace hub.
            </p>
          </div>
          <span className="tnum inline-flex self-start rounded-full border border-line bg-surface-muted/60 px-3 py-1 font-mono text-2xs text-foreground-muted sm:self-end">
            {uniqueItems.length} destinations
          </span>
        </div>
      </BorderGlow>

      <nav aria-label="All sections" className="space-y-6">
        {grouped.map(({ hub, items }) => (
          <section key={hub.id} aria-labelledby={`more-hub-${hub.id}`} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: hub.accent }}
                  aria-hidden="true"
                />
                <h2 id={`more-hub-${hub.id}`} className="text-base font-bold text-foreground">
                  {hub.label}
                </h2>
              </div>
              <p className="text-xs text-foreground-muted">{HUB_DESCRIPTIONS[hub.id] ?? ""}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((item) => (
                <SpotlightCard
                  key={item.href}
                  spotlightColor={hub.accent}
                  spotlightSize={260}
                  className="p-0"
                >
                  <Link
                    href={item.href}
                    className="flex h-full flex-col items-start gap-2.5 rounded-3xl p-4 transition-colors duration-150 hover:bg-surface-muted/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span
                      className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface-muted/70 text-lg"
                      style={{ color: hub.accent }}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="text-sm font-semibold text-foreground">{item.label}</span>
                  </Link>
                </SpotlightCard>
              ))}
            </div>
          </section>
        ))}
      </nav>
    </div>
  );
}
