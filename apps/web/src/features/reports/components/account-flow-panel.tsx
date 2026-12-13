import type { Account, MonthlyRollup } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { SignedMoney } from "@/components/ui/money";

type AccountFlowPanelProps = Readonly<{
  rollup: MonthlyRollup;
  accounts: readonly Account[];
}>;

export function AccountFlowPanel({ rollup, accounts }: AccountFlowPanelProps): ReactNode {
  return (
    <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={420} className="p-5 sm:p-6">
      <p className="text-base font-bold tracking-tight text-foreground">Net flow by account</p>
      <p className="mt-0.5 text-xs text-foreground-muted">Per-account monthly delta</p>
      <div className="mt-4 flex flex-col">
        {rollup.byAccount.map((entry) => {
          const account = accounts.find((item) => item.id === entry.accountId);
          return (
            <div
              key={entry.accountId}
              className="flex items-center gap-3 border-b border-line py-3 last:border-b-0"
            >
              <span className="text-sm font-medium text-foreground">
                {account?.name ?? "Unavailable account"}
              </span>
              <div className="flex-1" />
              <SignedMoney minor={entry.netMinor} />
            </div>
          );
        })}
      </div>
    </SpotlightCard>
  );
}
