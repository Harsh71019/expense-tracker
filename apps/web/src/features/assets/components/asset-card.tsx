"use client";

import {
  formatSignedCompactMinor,
  type Asset,
  type AssetOverviewItem,
  type NetWorthAsset
} from "@treasury-ops/shared";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { SignedMoney } from "@/components/ui/money";
import { tint } from "@/features/categories";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { useValuations } from "../hooks/use-valuations";
import { ASSET_KIND_COLOR, ASSET_KIND_ICON, ASSET_KIND_SHORT_LABEL } from "../model/asset-visuals";
import { Sparkline } from "./sparkline";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

function subMeta(asset: Asset): string {
  if (asset.kind === "fixed_deposit") {
    const rate =
      asset.annualRateBps === undefined ? undefined : (asset.annualRateBps / 100).toFixed(2);
    const matures =
      asset.maturityAt === undefined ? undefined : dateFormatter.format(asset.maturityAt);
    if (rate !== undefined && matures !== undefined) return `${rate}% p.a. · matures ${matures}`;
    if (matures !== undefined) return `Matures ${matures}`;
  }
  if (asset.kind === "gold" || asset.kind === "silver") {
    if (asset.quantityMilliUnits !== undefined) {
      return `${(asset.quantityMilliUnits / 1000).toFixed(3)} g · opened ${dateFormatter.format(asset.openedAt)}`;
    }
  }
  return `Opened ${dateFormatter.format(asset.openedAt)}`;
}

type AssetCardProps = Readonly<{
  asset: Asset;
  netWorthEntry: NetWorthAsset | undefined;
  overviewItem?: AssetOverviewItem | undefined;
  onAddValuation: (asset: Asset) => void;
  onHistory?: (asset: Asset) => void;
  onClose?: (asset: Asset) => void;
}>;

export function AssetCard({
  asset,
  netWorthEntry,
  overviewItem,
  onAddValuation
}: AssetCardProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const valuations = useValuations(asset.id, undefined, overviewItem === undefined);
  const items = valuations.data?.items ?? [];
  const latest = items[0];
  const color = ASSET_KIND_COLOR[asset.kind];

  const valueMinor =
    overviewItem?.currentValueMinor ?? latest?.valueMinor ?? netWorthEntry?.valueMinor;
  const valuedAt =
    overviewItem?.valuedAt ?? latest?.valuedAt ?? netWorthEntry?.valuedAt ?? undefined;
  const isProjected =
    overviewItem !== undefined
      ? overviewItem.latestSource === "maturity_projection"
      : latest?.source === "maturity_projection";
  const isStale = overviewItem?.isStale ?? false;
  const sparklineValues =
    overviewItem !== undefined
      ? overviewItem.sparklineMinor
      : items
          .slice()
          .reverse()
          .map((valuation) => valuation.valueMinor);
  const valuationCount =
    overviewItem !== undefined ? overviewItem.sparklineMinor.length : items.length;

  const medallionStyle: CSSProperties = {
    background: tint(color, 0.14),
    border: `1px solid ${tint(color, 0.28)}`
  };
  const badgeStyle: CSSProperties = {
    color,
    background: tint(color, 0.14),
    border: `1px solid ${tint(color, 0.28)}`
  };

  return (
    <SpotlightCard
      spotlightColor={color}
      spotlightSize={360}
      className="group/card flex h-full flex-col justify-between p-4 sm:p-5.5"
    >
      <Link
        href={`/assets/${asset.id}`}
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        aria-label={`View details for ${asset.name}`}
      >
        <div className="flex items-start gap-3.5">
          <div
            style={medallionStyle}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-[13px] text-xl transition-transform duration-200 group-hover/card:scale-105"
            aria-hidden="true"
          >
            {ASSET_KIND_ICON[asset.kind]}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-[17px] font-bold tracking-tight text-foreground transition-colors group-hover/card:text-accent">
                {asset.name}
              </span>
              <span
                style={badgeStyle}
                className="rounded-md px-1.5 py-0.5 font-mono text-2xs font-semibold tracking-wide uppercase"
              >
                {ASSET_KIND_SHORT_LABEL[asset.kind]}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-foreground-muted">{subMeta(asset)}</p>
          </div>
          <div className="grid h-8 w-8 place-items-center rounded-lg text-foreground-muted/60 transition-colors group-hover/card:text-accent">
            <ChevronRight size={18} />
          </div>
        </div>

        <div className="mt-4.5 flex items-end justify-between gap-2.5 sm:gap-3.5">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Current Value
            </p>
            {valueMinor === undefined ? (
              <p className="mt-0.5 text-sm text-foreground-muted">No valuation</p>
            ) : (
              <SignedMoney minor={valueMinor} size="lg" />
            )}
            <div className="tnum mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-2xs text-foreground-muted">
              {isProjected ? (
                <span className="rounded-[4px] border border-warning/30 bg-warning/10 px-1 py-0.5 font-mono text-2xs font-semibold text-warning">
                  ✦ PROJECTED
                </span>
              ) : null}
              {isStale ? (
                <span className="rounded-[4px] border border-expense/30 bg-expense/10 px-1 py-0.5 font-mono text-2xs font-semibold text-expense">
                  STALE &gt;30D
                </span>
              ) : null}
              {valuedAt == null ? null : dateFormatter.format(valuedAt)}
            </div>
            {overviewItem !== undefined &&
            asset.kind !== "loan_liability" &&
            overviewItem.investedCostMinor > 0 ? (
              <p
                className={`tnum mt-1 font-mono text-2xs font-semibold ${
                  overviewItem.unrealizedGainMinor >= 0 ? "text-income" : "text-expense"
                }`}
              >
                {privacyMode
                  ? "••••"
                  : `${overviewItem.unrealizedGainMinor >= 0 ? "+" : ""}${formatSignedCompactMinor(overviewItem.unrealizedGainMinor)}`}
                {overviewItem.unrealizedGainPct !== null
                  ? ` (${overviewItem.unrealizedGainPct >= 0 ? "+" : ""}${overviewItem.unrealizedGainPct.toFixed(1)}%)`
                  : ""}
              </p>
            ) : null}
          </div>
          <div className="max-w-[72px] shrink-0 overflow-hidden min-[360px]:max-w-none">
            <Sparkline values={sparklineValues} color={color} width={88} height={42} />
          </div>
        </div>
      </Link>

      <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAddValuation(asset);
          }}
          className="min-h-10 w-full rounded-xl border border-line bg-accent-glow px-3.5 py-2 text-xs font-semibold text-accent transition-colors hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-auto"
        >
          + Add valuation
        </button>
        <Link
          href={`/assets/${asset.id}`}
          className="tnum flex min-h-10 items-center justify-center rounded-xl px-2.5 py-2 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-auto"
        >
          {valuationCount} checkpoint{valuationCount === 1 ? "" : "s"} →
        </Link>
      </div>
    </SpotlightCard>
  );
}
