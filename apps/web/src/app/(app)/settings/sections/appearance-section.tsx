import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { AccentPicker } from "@/components/ui/accent-picker";
import { AuroraPicker } from "@/components/ui/aurora-picker";
import { CardOpacityPicker } from "@/components/ui/card-opacity-picker";
import { ThemePreferenceForm } from "@/components/ui/theme-toggle";
import { getStoredAccent } from "@/lib/accent-server";
import { getStoredAurora } from "@/lib/aurora-server";
import { getStoredCardOpacity } from "@/lib/card-opacity-server";
import { getStoredTheme } from "@/lib/theme-server";

export async function AppearanceSection(): Promise<ReactNode> {
  const [accent, aurora, cardOpacity, theme] = await Promise.all([
    getStoredAccent(),
    getStoredAurora(),
    getStoredCardOpacity(),
    getStoredTheme()
  ]);

  return (
    <SpotlightCard hoverable={false} className="space-y-6 p-5 sm:p-6">
      <ThemePreferenceForm current={theme} />
      <div className="border-t border-line pt-6">
        <AuroraPicker current={aurora} />
      </div>
      <div className="border-t border-line pt-6">
        <CardOpacityPicker current={cardOpacity} />
      </div>
      <div className="border-t border-line pt-6">
        <AccentPicker current={accent} />
      </div>
    </SpotlightCard>
  );
}
