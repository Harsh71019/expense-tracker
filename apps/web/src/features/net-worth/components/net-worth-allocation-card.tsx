"use client";

import { formatMinor, type AssetKind, type NetWorth } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { ChartCard, DonutChart, type DonutDatum } from "@/components/charts";
import { Money } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type AllocationBucket = Readonly<{
  key: string;
  label: string;
  amountMinor: number;
  color: string;
}>;

const ASSET_KIND_BUCKET_META: Record<AssetKind, Readonly<{ label: string; color: string }>> = {
  fixed_deposit: { label: "Fixed deposits", color: "var(--color-chart-2)" },
  investment: { label: "Investments", color: "var(--color-chart-4)" },
  gold: { label: "Gold", color: "var(--color-chart-5)" },
  silver: { label: "Silver", color: "var(--color-reversed)" },
  loan_receivable: { label: "Receivables", color: "var(--color-chart-6)" },
  loan_liability: { label: "Liabilities", color: "var(--color-expense)" }
};

function buildAllocationBuckets(netWorth: NetWorth): readonly AllocationBucket[] {
  const buckets: AllocationBucket[] = [];

  const accountsMinor = netWorth.accounts.reduce(
    (sum, account) => sum + (account.balanceMinor > 0 ? account.balanceMinor : 0),
    0
  );
  if (accountsMinor > 0) {
    buckets.push({
      key: "accounts",
      label: "Cash & bank accounts",
      amountMinor: accountsMinor,
      color: "var(--color-chart-1)"
    });
  }

  const byKind = new Map<AssetKind, number>();
  for (const asset of netWorth.assets) {
    if (asset.valueMinor <= 0) continue;
    byKind.set(asset.kind, (byKind.get(asset.kind) ?? 0) + asset.valueMinor);
  }

  for (const [kind, amountMinor] of byKind.entries()) {
    const meta = ASSET_KIND_BUCKET_META[kind];
    buckets.push({
      key: kind,
      label: meta.label,
      amountMinor,
      color: meta.color
    });
  }

  const receivablesMinor = netWorth.receivables.reduce(
    (sum, entry) => sum + (entry.outstandingMinor > 0 ? entry.outstandingMinor : 0),
    0
  );
  if (receivablesMinor > 0) {
    buckets.push({
      key: "receivables",
      label: "Debt given",
      amountMinor: receivablesMinor,
      color: "var(--color-chart-6)"
    });
  }

  return buckets.sort((a, b) => b.amountMinor - a.amountMinor);
}

export function NetWorthAllocationCard({ netWorth }: Readonly<{ netWorth: NetWorth }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const buckets = buildAllocationBuckets(netWorth);
  const totalMinor = buckets.reduce((sum, bucket) => sum + bucket.amountMinor, 0);

  if (totalMinor <= 0) {
    return null;
  }

  const donutData: readonly DonutDatum[] = buckets.map((bucket) => ({
    name: bucket.label,
    value: bucket.amountMinor,
    color: bucket.color
  }));

  const tableView = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th className="py-2 pr-4 font-semibold">Bucket</th>
            <th className="py-2 px-3 text-right font-semibold">Share</th>
            <th className="py-2 pl-3 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {buckets.map((bucket) => {
            const pct = Math.round((bucket.amountMinor / totalMinor) * 100);
            return (
              <tr key={bucket.key} className="transition-colors hover:bg-surface-muted/40">
                <td className="py-2.5 pr-4 font-medium text-foreground">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: bucket.color }}
                      aria-hidden="true"
                    />
                    {bucket.label}
                  </span>
                </td>
                <td className="tnum py-2.5 px-3 text-right font-mono text-foreground-muted">
                  {pct}%
                </td>
                <td className="tnum py-2.5 pl-3 text-right font-mono font-semibold text-foreground">
                  {privacyMode ? "₹ ••••••" : formatMinor(bucket.amountMinor)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <ChartCard
      eyebrow="Asset mix"
      title="Wealth allocation"
      subtitle="Distribution across liquid accounts, holdings, and receivables"
      spotlightColor="var(--color-chart-4)"
      table={tableView}
    >
      <div className="grid items-center gap-6 md:grid-cols-[240px_1fr]">
        <div className="flex justify-center">
          <DonutChart
            data={donutData}
            height={210}
            ariaLabel="Wealth allocation across accounts and assets"
          />
        </div>

        <div className="flex flex-col gap-3">
          {buckets.map((bucket) => {
            const pct = Math.round((bucket.amountMinor / totalMinor) * 100);
            return (
              <div key={bucket.key} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: bucket.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                    {bucket.label}
                  </span>
                  <span className="tnum font-mono text-xs text-foreground-muted">{pct}%</span>
                  <Money minor={bucket.amountMinor} size="sm" />
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full transition-[width] duration-500 ease-out"
                    style={{
                      width: `${Math.max(2, Math.min(100, pct))}%`,
                      backgroundColor: bucket.color
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ChartCard>
  );
}
