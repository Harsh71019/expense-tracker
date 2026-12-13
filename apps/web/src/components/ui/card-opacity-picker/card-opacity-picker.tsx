import type { ReactNode } from "react";

import { cardOpacityPreferenceKey } from "../../../lib/card-opacity";
import type { CardOpacityPreference } from "../../../lib/card-opacity";
import { CardOpacityForm } from "./card-opacity-form";

export function CardOpacityPicker({
  current
}: Readonly<{ current: CardOpacityPreference }>): ReactNode {
  return (
    <section className="space-y-5 rounded-xl border border-border bg-surface-muted/50 p-4 sm:p-5">
      <header>
        <h3 className="text-sm font-semibold text-foreground">Card transparency</h3>
        <p className="mt-1 text-xs leading-relaxed text-foreground-muted sm:text-sm">
          Adjust how much of the aurora sky shines through frosted glass cards, panels, and the
          sidebar.
        </p>
      </header>

      <CardOpacityForm key={cardOpacityPreferenceKey(current)} current={current} />
    </section>
  );
}
