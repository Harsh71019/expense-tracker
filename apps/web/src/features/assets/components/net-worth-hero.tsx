"use client";

import { formatSignedCompactMinor, type NetWorth } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { SignedMoney } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

export function NetWorthHero({ netWorth }: Readonly<{ netWorth: NetWorth }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const accountsMinor = netWorth.accounts.reduce((sum, account) => sum + account.balanceMinor, 0);
  const assetsMinor = netWorth.assets.reduce((sum, asset) => sum + asset.valueMinor, 0);
  const positiveAssets = netWorth.assets.filter((asset) => asset.valueMinor >= 0);
  const liabilities = netWorth.assets.filter((asset) => asset.valueMinor < 0);
  const assetsTotal = positiveAssets.reduce((sum, asset) => sum + asset.valueMinor, 0);
  const liabTotal = liabilities.reduce((sum, asset) => sum + asset.valueMinor, 0);
  const receivablesTotal = netWorth.receivables.reduce(
    (sum, entry) => sum + entry.outstandingMinor,
    0
  );

  const maskOrFormat = (minor: number): string =>
    privacyMode ? "₹ ••••••" : formatSignedCompactMinor(minor);

  return (
    <SpotlightCard
      as="section"
      spotlightColor="var(--color-accent)"
      spotlightSize={520}
      hoverable={false}
      className="p-6 sm:p-8"
    >
      <div
        className="pointer-events-none absolute -top-20 -right-10 h-80 w-80 rounded-full bg-accent-glow blur-3xl"
        aria-hidden="true"
      />
      <div className="relative flex flex-wrap items-end justify-between gap-8">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[1.5px] text-foreground-muted">
            TOTAL NET WORTH
          </p>
          <div className="mt-2.5">
            <SignedMoney minor={netWorth.netWorthMinor} size="hero" />
          </div>
          <p className="tnum mt-2 text-[13px] font-medium text-foreground-muted">
            as of {dateFormatter.format(netWorth.asOf)} · {maskOrFormat(accountsMinor)} in accounts
            + {maskOrFormat(assetsMinor)} in assets + {maskOrFormat(receivablesTotal)} debt given
          </p>
        </div>
        <div className="flex flex-wrap gap-3.5">
          <div className="min-w-34 rounded-2xl border border-line bg-surface-muted/45 px-5 py-4 backdrop-blur-sm transition-colors hover:border-line-strong">
            <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted">
              ASSETS
            </p>
            <p className="tnum mt-1.5 font-mono text-xl font-bold tracking-tight text-foreground">
              {maskOrFormat(assetsTotal)}
            </p>
            <p className="mt-1 text-2xs font-medium text-foreground-muted">
              {positiveAssets.length} open
            </p>
          </div>
          <div className="min-w-34 rounded-2xl border border-line bg-surface-muted/45 px-5 py-4 backdrop-blur-sm transition-colors hover:border-line-strong">
            <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted">
              LIABILITIES
            </p>
            <p
              className={`tnum mt-1.5 font-mono text-xl font-bold tracking-tight ${liabTotal < 0 ? "text-expense" : "text-foreground"}`}
            >
              {maskOrFormat(liabTotal)}
            </p>
            <p className="mt-1 text-2xs font-medium text-foreground-muted">
              {liabilities.length} loans owed
            </p>
          </div>
          <div className="min-w-34 rounded-2xl border border-line bg-surface-muted/45 px-5 py-4 backdrop-blur-sm transition-colors hover:border-line-strong">
            <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted">
              DEBT GIVEN
            </p>
            <p className="tnum mt-1.5 font-mono text-xl font-bold tracking-tight text-foreground">
              {maskOrFormat(receivablesTotal)}
            </p>
            <p className="mt-1 text-2xs font-medium text-foreground-muted">
              {netWorth.receivables.length} active
            </p>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}
