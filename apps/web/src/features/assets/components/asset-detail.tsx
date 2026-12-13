"use client";

import {
  calculateMarketValueMinor,
  formatMicroUnits,
  formatPricePerUnit,
  formatSignedCompactMinor,
  type Asset,
  type AssetsOverviewRange,
  type MarketRates,
  type MetalRate,
  type ValuationPage
} from "@treasury-ops/shared";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  History,
  Plus,
  RefreshCw,
  XCircle
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { BlurText, CountUp, RubberSegment, SpotlightCard } from "@/components/bits";
import { ChartCard, ChartTooltip } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Money, SignedMoney } from "@/components/ui/money";
import { tint } from "@/features/categories";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import { toast } from "@/lib/toast";

import { useAsset } from "../hooks/use-asset";
import {
  useAssetMarketValuation,
  useRefreshMarketQuote
} from "../hooks/use-asset-market-valuation";
import { useCloseAsset, useCreateValuation } from "../hooks/use-asset-mutations";
import { useMarketRates } from "../hooks/use-market-rates";
import { useValuations } from "../hooks/use-valuations";
import {
  ASSET_KIND_COLOR,
  ASSET_KIND_FULL_LABEL,
  ASSET_KIND_ICON,
  ASSET_KIND_SHORT_LABEL
} from "../model/asset-visuals";
import { AddValuationDialog } from "./add-valuation-dialog";
import { CloseAssetDialog } from "./close-asset-dialog";
import { DisposalEstimateModal } from "./disposal-estimate-modal";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

const shortDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  timeZone: "Asia/Kolkata"
});

const timeFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata"
});

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

type AssetDetailProps = Readonly<{
  initialAsset: Asset;
  initialValuations: ValuationPage;
  initialMarketRates: MarketRates | null;
}>;

export function AssetDetail({
  initialAsset,
  initialValuations,
  initialMarketRates
}: AssetDetailProps): ReactNode {
  const router = useRouter();
  const gradientId = useId();
  const { privacyMode } = usePrivacy();
  const assetQuery = useAsset(initialAsset.id, initialAsset);
  const asset = assetQuery.data ?? initialAsset;

  const valuationsQuery = useValuations(asset.id, initialValuations);
  const valuationItems = valuationsQuery.data?.items ?? initialValuations.items;

  const marketRatesQuery = useMarketRates(initialMarketRates);
  const marketRates = marketRatesQuery.data ?? initialMarketRates;

  const createValuation = useCreateValuation();
  const closeAssetMutation = useCloseAsset();

  const [addValuationOpen, setAddValuationOpen] = useState(false);
  const [closeAssetOpen, setCloseAssetOpen] = useState(false);
  const [disposalOpen, setDisposalOpen] = useState(false);
  const [trajectoryRange, setTrajectoryRange] = useState<AssetsOverviewRange>("all");

  const marketValuationQuery = useAssetMarketValuation(asset.id);
  const marketValuation = marketValuationQuery.data;
  const refreshQuoteMutation = useRefreshMarketQuote();

  const color = ASSET_KIND_COLOR[asset.kind];
  const latest = valuationItems[0];
  const initial = valuationItems[valuationItems.length - 1];

  const currentValueMinor = latest?.valueMinor ?? 0;
  const initialValueMinor = initial?.valueMinor ?? 0;
  const netGainMinor = currentValueMinor - initialValueMinor;
  const netGainPct =
    initialValueMinor !== 0
      ? ((netGainMinor / Math.abs(initialValueMinor)) * 100).toFixed(2)
      : undefined;

  const isPreciousMetal = asset.kind === "gold" || asset.kind === "silver";
  const quantityGrams =
    asset.quantityMilliUnits !== undefined ? asset.quantityMilliUnits / 1000 : undefined;
  const metalRate =
    asset.kind === "gold"
      ? marketRates?.gold
      : asset.kind === "silver"
        ? marketRates?.silver
        : undefined;

  const liveMarketValueMinor = calculateLegacyMetalMarketValue(asset.quantityMilliUnits, metalRate);

  const marketDiffMinor =
    liveMarketValueMinor !== undefined ? liveMarketValueMinor - currentValueMinor : undefined;

  async function handleSyncToMarket(): Promise<void> {
    if (liveMarketValueMinor === undefined) return;
    try {
      await createValuation.mutateAsync({
        assetId: asset.id,
        body: {
          valueMinor: liveMarketValueMinor,
          valuedAt: new Date(),
          source: "manual"
        }
      });
      toast.success("Valuation synced to indicative spot reference");
    } catch {
      toast.error("Could not sync valuation");
    }
  }

  async function handleConfirmClose(): Promise<void> {
    try {
      await closeAssetMutation.mutateAsync(asset.id);
      toast.success(`${asset.name} closed`);
      router.push("/assets");
    } catch {
      toast.error("Could not close asset");
    }
  }

  const medallionStyle: CSSProperties = {
    background: tint(color, 0.14),
    border: `1px solid ${tint(color, 0.28)}`,
    boxShadow: `0 0 24px ${tint(color, 0.12)}`
  };

  const badgeStyle: CSSProperties = {
    color,
    background: tint(color, 0.14),
    border: `1px solid ${tint(color, 0.28)}`
  };

  const anchorMs =
    latest !== undefined
      ? new Date(latest.valuedAt).getTime()
      : new Date(asset.updatedAt).getTime();

  const chronologicalValues = valuationItems
    .slice()
    .reverse()
    .filter((v) => {
      if (trajectoryRange === "all") return true;
      const days = trajectoryRange === "30d" ? 30 : trajectoryRange === "90d" ? 90 : 365;
      const cutoff = anchorMs - days * 86_400_000;
      return new Date(v.valuedAt).getTime() >= cutoff;
    })
    .map((v) => ({
      dateLabel: shortDateFormatter.format(new Date(v.valuedAt)),
      fullDate: dateFormatter.format(new Date(v.valuedAt)),
      valueMinor: v.valueMinor
    }));

  const trajectoryTable = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
            <th className="py-2 pr-4 font-semibold">Date</th>
            <th className="py-2 pl-3 text-right font-semibold">Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {chronologicalValues.map((point, index) => (
            <tr
              key={`${point.fullDate}-${index}`}
              className="transition-colors hover:bg-surface-muted/40"
            >
              <td className="py-2.5 pr-4 font-medium text-foreground">{point.fullDate}</td>
              <td className="tnum py-2.5 pl-3 text-right font-mono font-semibold text-foreground">
                <SignedMoney minor={point.valueMinor} size="sm" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs items={[{ label: "Assets", href: "/assets" }, { label: asset.name }]} />
        <Link
          href="/assets"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:text-foreground"
        >
          ← Back to all assets
        </Link>
      </div>

      {/* Hero Header Card */}
      <SpotlightCard
        as="header"
        spotlightColor={color}
        spotlightSize={520}
        hoverable={false}
        className="p-6 sm:p-8"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4 sm:items-center sm:gap-5">
            <div
              style={medallionStyle}
              className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-3xl transition-transform hover:scale-105"
              aria-hidden="true"
            >
              {ASSET_KIND_ICON[asset.kind]}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  <BlurText text={asset.name} />
                </h1>
                <span
                  style={badgeStyle}
                  className="rounded-md px-2 py-0.5 font-mono text-2xs font-bold tracking-wider uppercase"
                >
                  {ASSET_KIND_SHORT_LABEL[asset.kind]}
                </span>
                {asset.isClosed ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-foreground-muted/30 bg-surface-muted/45 px-2 py-0.5 font-mono text-2xs font-semibold text-foreground-muted uppercase">
                    <XCircle size={12} /> Closed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-income/30 bg-income/10 px-2 py-0.5 font-mono text-2xs font-semibold text-income uppercase">
                    <CheckCircle2 size={12} /> Active
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-foreground-muted">
                {ASSET_KIND_FULL_LABEL[asset.kind]} · Opened on{" "}
                {dateFormatter.format(asset.openedAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!asset.isClosed ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setDisposalOpen(true)}
                  className="flex items-center gap-1.5 border border-line px-3 py-2 text-xs font-semibold"
                >
                  <Calculator size={14} /> Estimate Disposal / Tax
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setAddValuationOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 font-semibold"
                >
                  <Plus size={16} /> Record valuation
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setCloseAssetOpen(true)}
                  className="border border-line text-xs text-foreground-muted transition-colors hover:border-expense/30 hover:text-expense"
                >
                  Close asset
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </SpotlightCard>

      {/* Metrics Deck */}
      <section
        aria-label="Asset Key Metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <SpotlightCard spotlightColor={color} spotlightSize={320} className="p-5">
          <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
            Current Valuation
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <SignedMoney minor={currentValueMinor} size="lg" />
          </div>
          <p className="mt-1.5 font-mono text-2xs text-foreground-muted">
            {latest
              ? `As of ${dateFormatter.format(new Date(latest.valuedAt))}`
              : "No valuations yet"}
          </p>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor={netGainMinor >= 0 ? "var(--color-income)" : "var(--color-expense)"}
          spotlightSize={320}
          className="p-5"
        >
          <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
            All-Time Growth
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <SignedMoney minor={netGainMinor} size="lg" />
            {netGainPct !== undefined ? (
              <span
                className={`tnum inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-2xs font-bold ${
                  netGainMinor >= 0
                    ? "border border-income/20 bg-income/10 text-income"
                    : "border border-expense/20 bg-expense/10 text-expense"
                }`}
              >
                {netGainMinor >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                {netGainPct}%
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 font-mono text-2xs text-foreground-muted">
            Initial: <SignedMoney minor={initialValueMinor} size="sm" />
          </p>
        </SpotlightCard>

        {asset.kind === "fixed_deposit" ? (
          <SpotlightCard spotlightColor={color} spotlightSize={320} className="p-5">
            <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
              Interest &amp; Maturity
            </p>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="tnum text-xl font-bold tracking-tight text-foreground">
                {asset.annualRateBps !== undefined
                  ? `${(asset.annualRateBps / 100).toFixed(2)}%`
                  : "—"}
              </span>
              <span className="font-mono text-2xs text-foreground-muted">p.a.</span>
            </div>
            <p className="mt-1.5 font-mono text-2xs text-foreground-muted">
              {asset.maturityAt
                ? `Matures ${dateFormatter.format(asset.maturityAt)}`
                : "No maturity set"}
            </p>
          </SpotlightCard>
        ) : isPreciousMetal ? (
          <SpotlightCard spotlightColor={color} spotlightSize={320} className="p-5">
            <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
              Holdings Weight
            </p>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="tnum text-xl font-bold tracking-tight text-foreground">
                {quantityGrams !== undefined ? quantityGrams.toFixed(3) : "—"}
              </span>
              <span className="font-mono text-2xs text-foreground-muted">grams</span>
            </div>
            <p className="mt-1.5 font-mono text-2xs text-foreground-muted">
              {asset.kind === "gold" ? "24 Karat Bullion / SGB" : "Silver Bullion"}
            </p>
          </SpotlightCard>
        ) : (
          <SpotlightCard spotlightColor={color} spotlightSize={320} className="p-5">
            <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
              Inception Date
            </p>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-lg font-bold tracking-tight text-foreground">
                {dateFormatter.format(asset.openedAt)}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-2xs text-foreground-muted">
              Recorded in personal ledger
            </p>
          </SpotlightCard>
        )}

        <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={320} className="p-5">
          <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
            History Snapshots
          </p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="tnum text-xl font-bold tracking-tight text-foreground">
              <CountUp value={valuationItems.length} />
            </span>
            <span className="font-mono text-2xs text-foreground-muted">
              record{valuationItems.length === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xs text-foreground-muted">
            Append-only valuation timeline
          </p>
        </SpotlightCard>
      </section>

      {/* Live Market Price & Sync Banner for Gold & Silver */}
      {isPreciousMetal && metalRate !== undefined ? (
        <SpotlightCard
          as="section"
          aria-label="Live Market Rate & Sync"
          spotlightColor={color}
          spotlightSize={480}
          className="p-6"
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-2.5 w-2.5 rounded-full ${
                    marketRates?.isStale ? "bg-expense" : "bg-income animate-pulse"
                  }`}
                />
                <p className="font-mono text-2xs font-bold tracking-widest text-accent uppercase">
                  INDICATIVE SPOT REFERENCE (GOLD API · INR)
                </p>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Current {asset.kind === "gold" ? "Gold" : "Silver"} Spot Rate:{" "}
                <span className="tnum text-accent">{metalRate.priceFormatted}</span>
              </h2>
              <p className="text-xs text-foreground-muted">
                Gold API global spot reference · Provider quote at{" "}
                {timeFormatter.format(new Date(metalRate.providerAsOf))}
                {marketRates?.isStale ? " · Stale — awaiting refresh" : ""}
              </p>
            </div>

            {quantityGrams !== undefined && liveMarketValueMinor !== undefined ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-muted/45 p-4 backdrop-blur-sm sm:flex-row sm:items-center">
                <div>
                  <p className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
                    Computed Holdings Value ({quantityGrams.toFixed(3)}g)
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <SignedMoney minor={liveMarketValueMinor} size="lg" />
                    {marketDiffMinor !== undefined && marketDiffMinor !== 0 ? (
                      <span
                        className={`font-mono text-2xs font-bold ${
                          marketDiffMinor > 0 ? "text-income" : "text-expense"
                        }`}
                      >
                        (<SignedMoney minor={marketDiffMinor} size="sm" /> vs book)
                      </span>
                    ) : null}
                  </div>
                </div>

                {!asset.isClosed ? (
                  <Button
                    type="button"
                    onClick={handleSyncToMarket}
                    disabled={createValuation.isPending}
                    className="flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold shadow-sm"
                  >
                    <RefreshCw
                      size={14}
                      className={createValuation.isPending ? "animate-spin" : ""}
                    />
                    {createValuation.isPending ? "Syncing…" : "Sync indicative rate"}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </SpotlightCard>
      ) : null}

      {/* Market-Linked Valuation Section */}
      {marketValuation !== undefined &&
        (marketValuation.quote !== null || marketValuation.position.quantityMicroUnits > 0) && (
          <SpotlightCard
            as="section"
            aria-label="Market Valuation Details"
            spotlightColor="var(--color-accent)"
            spotlightSize={480}
            className="space-y-4 p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-foreground">Market-Linked Valuation</h2>
                  {marketValuation.quote && (
                    <Badge
                      variant={
                        marketValuation.quote.freshness === "fresh"
                          ? "success"
                          : marketValuation.quote.freshness === "delayed"
                            ? "pending"
                            : marketValuation.quote.freshness === "stale"
                              ? "problem"
                              : "info"
                      }
                    >
                      Quote: {marketValuation.quote.freshness}
                    </Badge>
                  )}
                  {marketValuation.lastReconciledAt && (
                    <Badge variant="accent">
                      Reconciled from CAS (
                      {dateFormatter.format(new Date(marketValuation.lastReconciledAt))})
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  Live AMFI NAV / Spot pricing linked to {asset.name}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={refreshQuoteMutation.isPending}
                  onClick={async () => {
                    try {
                      await refreshQuoteMutation.mutateAsync(asset.id);
                      toast.success("Market quote refreshed");
                    } catch {
                      toast.error("Failed to refresh market quote");
                    }
                  }}
                >
                  <RefreshCw
                    size={12}
                    className={`mr-1.5 ${refreshQuoteMutation.isPending ? "animate-spin" : ""}`}
                  />
                  Refresh Quote
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setDisposalOpen(true)}
                >
                  <Calculator size={12} className="mr-1.5" /> Estimate Tax
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
                <p className="text-[11px] text-foreground-muted">Units / Holdings</p>
                <p className="tnum mt-0.5 font-mono text-lg font-bold text-foreground">
                  {formatMicroUnits(marketValuation.position.quantityMicroUnits)} units
                </p>
                <p className="mt-0.5 text-[10px] text-foreground-muted">
                  {marketValuation.position.eventCount} ledger position events
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
                <p className="text-[11px] text-foreground-muted">Live NAV / Price</p>
                <p className="tnum mt-0.5 font-mono text-lg font-bold text-foreground">
                  {marketValuation.quote
                    ? `₹${formatPricePerUnit(marketValuation.quote.priceMicroRupeesPerQuoteUnit)}`
                    : "Unavailable"}
                </p>
                {marketValuation.quote && (
                  <p className="mt-0.5 text-[10px] text-foreground-muted">
                    As of {dateFormatter.format(new Date(marketValuation.quote.providerAsOf))}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
                <p className="text-[11px] text-foreground-muted">Estimated Market Value</p>
                <div className="mt-0.5">
                  {marketValuation.estimatedValueMinor !== null ? (
                    <Money
                      minor={marketValuation.estimatedValueMinor}
                      size="lg"
                      className="text-accent"
                    />
                  ) : (
                    <span className="font-mono text-lg font-bold text-accent">—</span>
                  )}
                </div>
                {marketValuation.estimatedValueMinor !== null && latest !== undefined && (
                  <p className="mt-0.5 font-mono text-[10px] font-semibold">
                    <SignedMoney
                      minor={marketValuation.estimatedValueMinor - latest.valueMinor}
                      size="sm"
                    />{" "}
                    <span className="text-foreground-muted">vs book</span>
                  </p>
                )}
              </div>
            </div>
          </SpotlightCard>
        )}

      {/* Trajectory Growth Chart Card */}
      {valuationItems.length > 1 ? (
        <ChartCard
          eyebrow="Performance"
          title="Valuation Trajectory"
          subtitle={`Wealth trajectory recorded over ${chronologicalValues.length} valuation checkpoints`}
          spotlightColor={color}
          controls={
            <RubberSegment<AssetsOverviewRange>
              ariaLabel="Trajectory range"
              size="sm"
              value={trajectoryRange}
              onChange={setTrajectoryRange}
              options={[
                { value: "30d", label: "30D" },
                { value: "90d", label: "90D" },
                { value: "1y", label: "1Y" },
                { value: "all", label: "ALL" }
              ]}
            />
          }
          table={trajectoryTable}
        >
          <div
            role="img"
            aria-label={`Valuation trajectory for ${asset.name}`}
            className="h-[240px] w-full min-w-0"
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 640, height: 240 }}
            >
              <AreaChart
                data={chronologicalValues}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={color} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--color-grid)" />
                <XAxis
                  dataKey="dateLabel"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  tick={{
                    fill: "var(--color-foreground-muted)",
                    fontSize: 11,
                    fontFamily: "var(--font-mono)"
                  }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) => formatYAxisTick(v, privacyMode)}
                  tick={{
                    fill: "var(--color-foreground-muted)",
                    fontSize: 11,
                    fontFamily: "var(--font-mono)"
                  }}
                />
                <Tooltip
                  cursor={{
                    stroke: "var(--color-line-strong)",
                    strokeWidth: 1,
                    strokeDasharray: "3 3"
                  }}
                  content={<ChartTooltip />}
                />
                <Area
                  type="monotone"
                  dataKey="valueMinor"
                  name="Value"
                  stroke={color}
                  strokeWidth={2.5}
                  fill={`url(#${gradientId})`}
                  dot={{
                    r: 3.5,
                    fill: "var(--color-surface-elevated)",
                    stroke: color,
                    strokeWidth: 2
                  }}
                  activeDot={{
                    r: 5.5,
                    fill: color,
                    stroke: "var(--color-surface-elevated)",
                    strokeWidth: 2
                  }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      ) : null}

      {/* Valuation History Timeline Table */}
      <SpotlightCard
        as="section"
        aria-label="Valuation History Log"
        spotlightColor="var(--color-chart-1)"
        spotlightSize={480}
        className="p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <History size={18} className="text-accent" /> Valuation History
            </h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              Immutable checkpoints stored in the ledger
            </p>
          </div>
          {!asset.isClosed ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddValuationOpen(true)}
              className="text-xs font-semibold"
            >
              + Add valuation
            </Button>
          ) : null}
        </div>

        {valuationItems.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-foreground-muted">No valuations recorded yet.</p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Valuation</th>
                  <th className="py-3 px-3">Change</th>
                  <th className="py-3 px-3">Type / Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line font-mono">
                {valuationItems.map((valItem, idx) => {
                  const nextOlder = valuationItems[idx + 1];
                  const deltaMinor =
                    nextOlder !== undefined ? valItem.valueMinor - nextOlder.valueMinor : undefined;

                  return (
                    <tr
                      key={valItem.id}
                      className="transition-colors duration-150 hover:bg-surface-muted/40"
                    >
                      <td className="py-3.5 px-3 font-sans text-xs font-medium text-foreground">
                        {dateFormatter.format(new Date(valItem.valuedAt))}
                      </td>
                      <td className="tnum py-3.5 px-3 text-sm font-bold text-foreground">
                        <SignedMoney minor={valItem.valueMinor} size="sm" />
                      </td>
                      <td className="tnum py-3.5 px-3 text-xs">
                        {deltaMinor === undefined ? (
                          <span className="text-foreground-muted">— (Opening)</span>
                        ) : deltaMinor === 0 ? (
                          <span className="text-foreground-muted">0.00</span>
                        ) : (
                          <SignedMoney minor={deltaMinor} size="sm" />
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-xs">
                        {valItem.source === "maturity_projection" ? (
                          <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-0.5 font-mono text-2xs font-semibold text-warning">
                            ✦ PROJECTED
                          </span>
                        ) : (
                          <span className="rounded-md border border-line bg-surface-muted/45 px-2 py-0.5 font-mono text-2xs font-medium text-foreground-muted">
                            MANUAL ENTRY
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SpotlightCard>

      {/* Dialogs */}
      {addValuationOpen ? (
        <AddValuationDialog asset={asset} onClose={() => setAddValuationOpen(false)} />
      ) : null}

      {closeAssetOpen ? (
        <CloseAssetDialog
          asset={asset}
          isPending={closeAssetMutation.isPending}
          onCancel={() => setCloseAssetOpen(false)}
          onConfirm={handleConfirmClose}
        />
      ) : null}

      <DisposalEstimateModal
        asset={asset}
        valuationDetails={marketValuation}
        open={disposalOpen}
        onOpenChange={setDisposalOpen}
      />
    </div>
  );
}

function calculateLegacyMetalMarketValue(
  quantityMilliUnits: number | undefined,
  metalRate: MetalRate | undefined
): number | undefined {
  if (
    quantityMilliUnits === undefined ||
    !Number.isSafeInteger(quantityMilliUnits) ||
    quantityMilliUnits < 1 ||
    quantityMilliUnits > Math.floor(Number.MAX_SAFE_INTEGER / 1_000) ||
    metalRate === undefined
  ) {
    return undefined;
  }

  return calculateMarketValueMinor(quantityMilliUnits * 1_000, metalRate.priceMicroRupeesPerGram);
}
