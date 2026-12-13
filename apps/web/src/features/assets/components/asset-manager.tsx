"use client";

import type {
  Asset,
  AssetKind,
  AssetOverviewItem,
  AssetsOverview,
  AssetsOverviewRange,
  NetWorth
} from "@treasury-ops/shared";
import { AlertTriangle, FileSpreadsheet, Landmark, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { AnimatedList, AnimatedListItem, BorderGlow, RubberSegment } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useNetWorth } from "@/features/net-worth";
import { toast } from "@/lib/toast";

import { useCloseAsset } from "../hooks/use-asset-mutations";
import { useAssets } from "../hooks/use-assets";
import { useAssetsOverview } from "../hooks/use-assets-overview";
import { ASSET_KIND_ORDER, ASSET_KIND_SHORT_LABEL } from "../model/asset-visuals";
import { AddValuationDialog } from "./add-valuation-dialog";
import { AssetCard } from "./asset-card";
import { AssetHistoryDrawer } from "./asset-history-drawer";
import { AssetsAnalyticsPanel } from "./assets-analytics-panel";
import { AssetsKpiStrip } from "./assets-kpi-strip";
import { CloseAssetDialog } from "./close-asset-dialog";
import { CreateAssetDrawer } from "./create-asset-drawer";
import { NetWorthHero } from "./net-worth-hero";

const RANGE_OPTIONS: ReadonlyArray<{ value: AssetsOverviewRange; label: string }> = [
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
  { value: "1y", label: "1Y" },
  { value: "all", label: "ALL" }
];

type AssetManagerProps = Readonly<{
  initialAssets: Asset[];
  initialNetWorth: NetWorth | null;
  initialOverview?: AssetsOverview | null;
}>;

export function AssetManager({
  initialAssets,
  initialNetWorth,
  initialOverview
}: AssetManagerProps): ReactNode {
  const [range, setRange] = useState<AssetsOverviewRange>("90d");
  const overviewQuery = useAssetsOverview(range, initialOverview, "90d");
  const assets = useAssets(initialAssets);
  const netWorth = useNetWorth(initialNetWorth ?? undefined);
  const closeAsset = useCloseAsset();

  const [filter, setFilter] = useState<AssetKind | "all">("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [valuationTarget, setValuationTarget] = useState<Asset>();
  const [historyTarget, setHistoryTarget] = useState<Asset>();
  const [closeTarget, setCloseTarget] = useState<Asset>();
  const [searchQuery, setSearchQuery] = useState("");

  const overview = overviewQuery.data ?? initialOverview ?? undefined;
  const effectiveNetWorth = overview?.netWorth ?? netWorth.data ?? initialNetWorth ?? undefined;

  const overviewById = new Map<string, AssetOverviewItem>(
    (overview?.assets ?? []).map((item) => [item.asset.id, item])
  );

  const open: Asset[] =
    overview !== undefined
      ? overview.assets.map((item) => item.asset).filter((asset) => !asset.isClosed)
      : (assets.data ?? initialAssets).filter((asset) => !asset.isClosed);

  const counts: Partial<Record<AssetKind, number>> = {};
  for (const asset of open) {
    counts[asset.kind] = (counts[asset.kind] ?? 0) + 1;
  }
  const visibleKinds = ASSET_KIND_ORDER.filter((kind) => (counts[kind] ?? 0) > 0);
  let shown = filter === "all" ? open : open.filter((asset) => asset.kind === filter);

  if (searchQuery.trim() !== "") {
    const q = searchQuery.toLowerCase().trim();
    shown = shown.filter((asset) => asset.name.toLowerCase().includes(q));
  }

  const isFiltered = searchQuery.trim() !== "" || filter !== "all";

  async function confirmClose(): Promise<void> {
    if (closeTarget === undefined) return;
    try {
      await closeAsset.mutateAsync(closeTarget.id);
      setCloseTarget(undefined);
      toast.success("Asset closed");
    } catch {
      toast.error("Could not close this asset");
    }
  }

  return (
    <section className="space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
                Wealth &amp; holdings
              </p>
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Assets &amp; net worth
              </h1>
            </div>
            <RubberSegment
              ariaLabel="Asset history range"
              options={RANGE_OPTIONS}
              value={range}
              onChange={setRange}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/debts-given"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              <Landmark className="h-3.5 w-3.5 text-accent" />
              Debt Given
            </Link>
            <Link
              href="/portfolio-import"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-accent" />
              Import CAS Statement
            </Link>
            <Button type="button" className="rounded-full" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1 h-4 w-4" /> New asset
            </Button>
          </div>
        </div>
      </BorderGlow>

      {overview !== undefined && overview.summary.staleCount > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/35 bg-warning/10 px-4 py-3 text-xs text-foreground"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
            <span>
              <strong className="font-semibold">
                {overview.summary.staleCount} holding
                {overview.summary.staleCount === 1 ? " has" : "s have"} stale valuations
              </strong>{" "}
              (last valued more than 30 days ago). Update a checkpoint below to keep net worth
              accurate.
            </span>
          </div>
        </div>
      ) : null}

      {overview !== undefined ? <AssetsKpiStrip summary={overview.summary} /> : null}

      {effectiveNetWorth !== undefined ? <NetWorthHero netWorth={effectiveNetWorth} /> : null}

      {overview !== undefined ? <AssetsAnalyticsPanel overview={overview} /> : null}

      {open.length > 0 && (
        <div
          className={`glass-card mb-5 flex flex-wrap items-center gap-3.5 rounded-3xl p-4 transition-all duration-200 ${
            isFiltered ? "border-accent/40 shadow-sm" : ""
          }`}
        >
          <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 rounded-2xl border border-line bg-surface-muted/45 px-3.5 transition-colors focus-within:border-accent/60 focus-within:bg-surface-muted focus-within:ring-2 focus-within:ring-accent/20 sm:min-w-56 sm:basis-auto">
            <span className="text-sm font-semibold text-foreground-muted/70" aria-hidden="true">
              ⌕
            </span>
            <input
              value={searchQuery}
              name="assetSearch"
              autoComplete="off"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search assets by name…"
              aria-label="Search assets"
              className="min-h-10 w-full bg-transparent py-2 text-base text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
            />
            {searchQuery !== "" && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search input"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs text-foreground-muted hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                ✕
              </button>
            )}
          </div>

          <RubberSegment<AssetKind | "all">
            ariaLabel="Filter assets by kind"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: `All (${open.length})` },
              ...visibleKinds.map((kind) => ({
                value: kind,
                label: `${ASSET_KIND_SHORT_LABEL[kind]} (${counts[kind] ?? 0})`
              }))
            ]}
          />

          {isFiltered && (
            <div className="flex w-full flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
              <span className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
                Active:
              </span>
              {searchQuery !== "" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
                  <span>Search: &quot;{searchQuery}&quot;</span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="hover:text-foreground focus-visible:outline-none"
                    aria-label="Remove search filter"
                  >
                    ×
                  </button>
                </span>
              )}
              {filter !== "all" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
                  <span>Kind: {ASSET_KIND_SHORT_LABEL[filter]}</span>
                  <button
                    type="button"
                    onClick={() => setFilter("all")}
                    className="hover:text-foreground focus-visible:outline-none"
                    aria-label="Remove kind filter"
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {shown.length === 0 ? (
        <EmptyState
          title="No active assets"
          description="Add an asset or liability to include it in net worth."
          action={
            <Button type="button" onClick={() => setCreateOpen(true)}>
              New asset
            </Button>
          }
        />
      ) : (
        <AnimatedList className="grid gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((asset, index) => (
            <AnimatedListItem key={asset.id} index={index}>
              <AssetCard
                asset={asset}
                netWorthEntry={effectiveNetWorth?.assets.find(
                  (entry) => entry.assetId === asset.id
                )}
                overviewItem={overviewById.get(asset.id)}
                onAddValuation={setValuationTarget}
                onHistory={setHistoryTarget}
                onClose={setCloseTarget}
              />
            </AnimatedListItem>
          ))}
        </AnimatedList>
      )}

      {createOpen ? <CreateAssetDrawer onClose={() => setCreateOpen(false)} /> : null}

      {valuationTarget === undefined ? null : (
        <AddValuationDialog asset={valuationTarget} onClose={() => setValuationTarget(undefined)} />
      )}

      {historyTarget === undefined ? null : (
        <AssetHistoryDrawer asset={historyTarget} onClose={() => setHistoryTarget(undefined)} />
      )}

      {closeTarget === undefined ? null : (
        <CloseAssetDialog
          asset={closeTarget}
          isPending={closeAsset.isPending}
          onCancel={() => setCloseTarget(undefined)}
          onConfirm={() => void confirmClose()}
        />
      )}
    </section>
  );
}
