import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { AccentPicker } from "@/components/ui/accent-picker";
import { ThemePreferenceForm } from "@/components/ui/theme-toggle";
import { getStoredAccent } from "@/lib/accent-server";
import { getStoredTheme } from "@/lib/theme-server";

export async function AppearanceSection(): Promise<ReactNode> {
  const [accent, theme] = await Promise.all([getStoredAccent(), getStoredTheme()]);

  return (
    <SpotlightCard hoverable={false} className="space-y-6 p-5 sm:p-6">
      <ThemePreferenceForm current={theme} />
      <div className="border-t border-line pt-6">
        <AccentPicker current={accent} />
      </div>
    </SpotlightCard>
  );
}
