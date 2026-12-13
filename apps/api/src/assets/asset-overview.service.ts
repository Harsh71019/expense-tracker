import { Injectable } from "@nestjs/common";
import {
  AssetsOverviewSchema,
  type Asset,
  type AssetKind,
  type AssetOverviewHistoryPoint,
  type AssetOverviewItem,
  type AssetOverviewKindBreakdown,
  type AssetsOverview,
  type AssetsOverviewRange,
  type Valuation
} from "@treasury-ops/shared";

import { AccountRepository } from "../accounts/account.repository.js";
import { AssetFundingRepository } from "../asset-fundings/asset-funding.repository.js";
import {
  addDaysUtc,
  addMonthsInIST,
  istCalendarDateStartUtc,
  toISTCalendarDate
} from "../common/time/ist.js";
import { ReceivableNetWorthReadService } from "../receivables/receivable-net-worth-read.service.js";
import { AssetRepository } from "./asset.repository.js";
import { ValuationRepository } from "./valuation.repository.js";

const STALE_VALUATION_DAYS = 30;
const STALE_VALUATION_MS = STALE_VALUATION_DAYS * 86_400_000;
const ONE_DAY_MS = 86_400_000;
const MAX_SPARKLINE_POINTS = 20;

const CHECKPOINT_LABEL_FMT = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  timeZone: "Asia/Kolkata"
});

const MONTH_LABEL_FMT = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "2-digit",
  timeZone: "Asia/Kolkata"
});

type FundingRow = Readonly<{ assetId: string; amountMinor: number; occurredAt: Date }>;

function computeUnrealizedPct(gainMinor: number, costMinor: number): number | null {
  if (costMinor <= 0) return null;
  return Math.round((gainMinor / costMinor) * 10000) / 100;
}

function valuationAssetValueAt(
  asset: Asset,
  chronologicalValuations: readonly Valuation[],
  chronologicalFundings: readonly FundingRow[],
  cutoff: Date
): { valueMinor: number; costMinor: number; latest: Valuation | undefined } {
  if (asset.openedAt > cutoff) {
    return { valueMinor: 0, costMinor: 0, latest: undefined };
  }

  let latest: Valuation | undefined;
  let earliest: Valuation | undefined;
  for (const v of chronologicalValuations) {
    if (v.valuedAt > cutoff) break;
    if (earliest === undefined) earliest = v;
    latest = v;
  }

  let contributedAfterLatest = 0;
  let fundingsCost = 0;
  for (const f of chronologicalFundings) {
    if (f.occurredAt > cutoff) break;
    if (latest === undefined || f.occurredAt > latest.valuedAt) {
      contributedAfterLatest += f.amountMinor;
    }
    if (earliest === undefined || earliest.valueMinor === 0 || f.occurredAt > earliest.valuedAt) {
      fundingsCost += f.amountMinor;
    }
  }

  const valueMinor = (latest?.valueMinor ?? 0) + contributedAfterLatest;
  const costMinor =
    asset.kind === "loan_liability" ? 0 : (earliest?.valueMinor ?? 0) + fundingsCost;

  return { valueMinor, costMinor, latest };
}

function buildCheckpoints(
  range: AssetsOverviewRange,
  allAssets: readonly Asset[],
  asOf: Date
): Date[] {
  const todayStart = istCalendarDateStartUtc(asOf);
  let startDate: Date;

  if (range === "30d") {
    startDate = addDaysUtc(todayStart, -30);
  } else if (range === "90d") {
    startDate = addDaysUtc(todayStart, -90);
  } else if (range === "1y") {
    startDate = istCalendarDateStartUtc(addMonthsInIST(asOf, -12));
  } else {
    const earliestOpened = allAssets.reduce<Date | null>(
      (min, a) => (min === null || a.openedAt < min ? a.openedAt : min),
      null
    );
    startDate =
      earliestOpened !== null && earliestOpened < addDaysUtc(todayStart, -30)
        ? istCalendarDateStartUtc(earliestOpened)
        : addDaysUtc(todayStart, -90);
  }

  const spanDays = Math.max(
    1,
    Math.round((todayStart.getTime() - startDate.getTime()) / ONE_DAY_MS)
  );
  const targetPoints = range === "30d" ? 16 : 18;
  const stepDays = Math.max(1, Math.ceil(spanDays / targetPoints));

  const checkpoints: Date[] = [];
  for (let day = 0; day < spanDays; day += stepDays) {
    checkpoints.push(addDaysUtc(startDate, day));
  }
  const last = checkpoints.at(-1);
  if (last === undefined || last.getTime() !== todayStart.getTime()) {
    checkpoints.push(todayStart);
  }
  return checkpoints;
}

@Injectable()
export class AssetOverviewService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly assets: AssetRepository,
    private readonly valuations: ValuationRepository,
    private readonly fundings: AssetFundingRepository,
    private readonly receivablesRead: ReceivableNetWorthReadService
  ) {}

  async getOverview(userId: string, range: AssetsOverviewRange): Promise<AssetsOverview> {
    const asOf = new Date();
    const [accounts, allAssets, receivables] = await Promise.all([
      this.accounts.list(userId),
      this.assets.list(userId),
      this.receivablesRead.listActive(userId)
    ]);

    const assetIds = allAssets.map((a) => a.id);
    const [allValuations, activeFundings] = await Promise.all([
      this.valuations.listForAssets(userId, assetIds),
      this.fundings.listActiveForAssets(userId, assetIds)
    ]);

    // Group valuations chronologically (oldest -> newest) per asset
    const valuationsByAsset = new Map<string, Valuation[]>();
    for (const row of allValuations) {
      const bucket = valuationsByAsset.get(row.assetId) ?? [];
      bucket.push(row);
      valuationsByAsset.set(row.assetId, bucket);
    }
    for (const bucket of valuationsByAsset.values()) {
      bucket.reverse();
    }

    // Group active fundings chronologically per asset
    const fundingsByAsset = new Map<string, FundingRow[]>();
    for (const row of activeFundings) {
      const bucket = fundingsByAsset.get(row.assetId) ?? [];
      bucket.push(row);
      fundingsByAsset.set(row.assetId, bucket);
    }
    for (const bucket of fundingsByAsset.values()) {
      bucket.sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
    }

    const netWorthAccounts = accounts.map((a) => ({
      accountId: a.id,
      name: a.name,
      balanceMinor: a.balanceMinor
    }));
    const accountsMinor = netWorthAccounts.reduce((sum, a) => sum + a.balanceMinor, 0);
    const receivablesMinor = receivables.reduce((sum, r) => sum + r.outstandingMinor, 0);

    let grossAssetsMinor = 0;
    let liabilitiesMinor = 0;
    let totalInvestedCostMinor = 0;
    let staleCount = 0;

    const kindMap = new Map<
      AssetKind,
      {
        count: number;
        investedCostMinor: number;
        currentValueMinor: number;
        staleCount: number;
      }
    >();

    const overviewItems: AssetOverviewItem[] = [];
    const netWorthAssets = [];

    for (const asset of allAssets) {
      const assetVals = valuationsByAsset.get(asset.id) ?? [];
      const assetFunds = fundingsByAsset.get(asset.id) ?? [];
      const current = valuationAssetValueAt(asset, assetVals, assetFunds, asOf);

      const referenceDate = current.latest?.valuedAt ?? asset.openedAt;
      const isStale =
        !asset.isClosed &&
        asset.kind !== "loan_liability" &&
        asOf.getTime() - referenceDate.getTime() > STALE_VALUATION_MS;

      if (isStale) staleCount += 1;

      if (current.valueMinor >= 0) {
        grossAssetsMinor += current.valueMinor;
      } else {
        liabilitiesMinor += current.valueMinor;
      }
      totalInvestedCostMinor += current.costMinor;

      const gainMinor =
        asset.kind === "loan_liability" ? 0 : current.valueMinor - current.costMinor;
      const gainPct =
        asset.kind === "loan_liability" ? null : computeUnrealizedPct(gainMinor, current.costMinor);

      const rawSparkline = assetVals.slice(-MAX_SPARKLINE_POINTS).map((v) => v.valueMinor);
      if (rawSparkline.length === 0) {
        rawSparkline.push(current.valueMinor);
      } else if (rawSparkline.at(-1) !== current.valueMinor) {
        rawSparkline.push(current.valueMinor);
      }

      overviewItems.push({
        asset,
        currentValueMinor: current.valueMinor,
        investedCostMinor: current.costMinor,
        unrealizedGainMinor: gainMinor,
        unrealizedGainPct: gainPct,
        valuedAt: current.latest?.valuedAt ?? null,
        latestSource: current.latest?.source ?? null,
        isStale,
        sparklineMinor: rawSparkline
      });

      netWorthAssets.push({
        assetId: asset.id,
        name: asset.name,
        kind: asset.kind,
        valueMinor: current.valueMinor,
        valuedAt: current.latest?.valuedAt ?? null
      });

      const prevKind = kindMap.get(asset.kind) ?? {
        count: 0,
        investedCostMinor: 0,
        currentValueMinor: 0,
        staleCount: 0
      };
      kindMap.set(asset.kind, {
        count: prevKind.count + 1,
        investedCostMinor: prevKind.investedCostMinor + current.costMinor,
        currentValueMinor: prevKind.currentValueMinor + current.valueMinor,
        staleCount: prevKind.staleCount + (isStale ? 1 : 0)
      });
    }

    const byKind: AssetOverviewKindBreakdown[] = [...kindMap.entries()]
      .map(([kind, entry]) => {
        const gainMinor =
          kind === "loan_liability" ? 0 : entry.currentValueMinor - entry.investedCostMinor;
        return {
          kind,
          count: entry.count,
          investedCostMinor: entry.investedCostMinor,
          currentValueMinor: entry.currentValueMinor,
          unrealizedGainMinor: gainMinor,
          unrealizedGainPct:
            kind === "loan_liability"
              ? null
              : computeUnrealizedPct(gainMinor, entry.investedCostMinor),
          staleCount: entry.staleCount
        };
      })
      .sort((a, b) => Math.abs(b.currentValueMinor) - Math.abs(a.currentValueMinor));

    const checkpoints = buildCheckpoints(range, allAssets, asOf);
    const labelFmt = range === "all" || range === "1y" ? MONTH_LABEL_FMT : CHECKPOINT_LABEL_FMT;
    const history: AssetOverviewHistoryPoint[] = checkpoints.map((dayStart, idx) => {
      const isLast = idx === checkpoints.length - 1;
      const cutoff = isLast ? asOf : new Date(dayStart.getTime() + ONE_DAY_MS - 1);
      let pointAssets = 0;
      let pointCost = 0;
      for (const asset of allAssets) {
        const snap = valuationAssetValueAt(
          asset,
          valuationsByAsset.get(asset.id) ?? [],
          fundingsByAsset.get(asset.id) ?? [],
          cutoff
        );
        pointAssets += snap.valueMinor;
        pointCost += snap.costMinor;
      }
      return {
        date: toISTCalendarDate(dayStart),
        label: labelFmt.format(dayStart),
        assetsMinor: pointAssets,
        investedCostMinor: pointCost,
        netWorthMinor: accountsMinor + pointAssets + receivablesMinor
      };
    });

    const netAssetsMinor = grossAssetsMinor + liabilitiesMinor;
    const unrealizedGainMinor = grossAssetsMinor - totalInvestedCostMinor;

    return AssetsOverviewSchema.parse({
      range,
      asOf,
      netWorth: {
        asOf,
        netWorthMinor: accountsMinor + netAssetsMinor + receivablesMinor,
        accounts: netWorthAccounts,
        assets: netWorthAssets,
        receivables
      },
      summary: {
        netWorthMinor: accountsMinor + netAssetsMinor + receivablesMinor,
        accountsMinor,
        receivablesMinor,
        grossAssetsMinor,
        liabilitiesMinor,
        netAssetsMinor,
        investedCostMinor: totalInvestedCostMinor,
        unrealizedGainMinor,
        unrealizedGainPct: computeUnrealizedPct(unrealizedGainMinor, totalInvestedCostMinor),
        activeCount: allAssets.length,
        staleCount
      },
      byKind,
      history,
      assets: overviewItems
    });
  }
}
