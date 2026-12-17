import type { ReactNode } from "react";

import { auroraPreferenceKey } from "../../../lib/aurora";
import type { AuroraPreference } from "../../../lib/aurora";
import { AuroraPreferenceForm } from "./aurora-preference-form";

export function AuroraPicker({ current }: Readonly<{ current: AuroraPreference }>): ReactNode {
  return (
    <section className="space-y-5 rounded-xl border border-border bg-surface-muted/50 p-4 sm:p-5">
      <header>
        <h2 className="text-sm font-semibold text-foreground">Aurora sky</h2>
        <p className="mt-1 text-xs leading-relaxed text-foreground-muted sm:text-sm">
          Customize the three-color ambient aurora backdrop across the app. Choose a curated palette
          or fine-tune all three color stops.
        </p>
      </header>

      <AuroraPreferenceForm key={auroraPreferenceKey(current)} current={current} />
    </section>
  );
}
