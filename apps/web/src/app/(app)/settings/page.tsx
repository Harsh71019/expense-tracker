import type { ReactNode } from "react";

import { BorderGlow } from "@/components/bits";
import { PageShell } from "@/components/ui/page-shell";

import { AppearanceSection } from "./sections/appearance-section";
import { DeveloperAccessSection } from "./sections/developer-access-section";
import { IncomeSection } from "./sections/income-section";
import { ProfileSection } from "./sections/profile-section";
import { ProtectionSection } from "./sections/protection-section";
import { ReservesSection } from "./sections/reserves-section";
import { SettingsTabList } from "./settings-tab-list";
import { SETTINGS_TABS, settingsTabFromParam } from "./settings-tabs";
import type { SettingsTab } from "./settings-tabs";

interface SettingsSearchParams {
  tab?: string | string[];
}

async function renderTab(tab: SettingsTab): Promise<ReactNode> {
  if (tab === "appearance") {
    return AppearanceSection();
  }
  if (tab === "income") {
    return IncomeSection();
  }
  if (tab === "protection") {
    return ProtectionSection();
  }
  if (tab === "reserves") {
    return ReservesSection();
  }
  if (tab === "api-keys") {
    return DeveloperAccessSection();
  }
  return ProfileSection();
}

export default async function SettingsPage({
  searchParams
}: Readonly<{ searchParams: Promise<SettingsSearchParams> }>): Promise<ReactNode> {
  const activeTab = settingsTabFromParam((await searchParams).tab);
  const activeMeta = SETTINGS_TABS.find((item) => item.id === activeTab);

  return (
    <PageShell width="standard" className="animate-fade-in">
      <BorderGlow glowColor="var(--color-accent)">
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[0.18em] text-accent uppercase">
                Account / settings
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Settings
              </h1>
              <p className="mt-1 text-sm text-foreground-muted">
                Your profile, appearance, income, protection, reserves, and API access.
              </p>
            </div>
            {activeMeta === undefined ? null : (
              <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-line bg-surface-muted/60 px-3 py-1 font-mono text-2xs text-foreground-muted sm:self-end">
                <span className="live-dot text-accent" aria-hidden="true" />
                {activeMeta.label}
              </span>
            )}
          </div>
          <SettingsTabList activeTab={activeTab} />
        </div>
      </BorderGlow>

      <div
        id={`settings-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`settings-tab-${activeTab}`}
        tabIndex={0}
        className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        {await renderTab(activeTab)}
      </div>
    </PageShell>
  );
}
