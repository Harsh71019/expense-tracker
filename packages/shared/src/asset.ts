import { z } from "zod";

import { AccountIdSchema } from "./account.js";
import { PageInfoSchema } from "./pagination.js";
import { NetWorthReceivableSchema } from "./receivable.js";

const SignedMinorSchema = z
  .number()
  .int()
  .min(Number.MIN_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER);

export const AssetKindSchema = z.enum([
  "loan_receivable",
  "loan_liability",
  "fixed_deposit",
  "gold",
  "silver",
  "investment"
]);

export const AssetIdSchema = z.string().uuid("Asset id must be a UUID.");

export const CreateAssetSchema = z
  .object({
    kind: AssetKindSchema,
    name: z.string().trim().min(1).max(80),
    openedAt: z.coerce.date(),
    maturityAt: z.coerce.date().optional(),
    annualRateBps: z.number().int().min(0).max(100_00).optional(),
    quantityMilliUnits: z.number().int().positive().optional(),
    openingValueMinor: SignedMinorSchema
  })
  .refine((value) => value.kind === "fixed_deposit" || value.maturityAt === undefined, {
    message: "maturityAt only applies to fixed deposits.",
    path: ["maturityAt"]
  })
  .refine((value) => value.kind === "fixed_deposit" || value.annualRateBps === undefined, {
    message: "annualRateBps only applies to fixed deposits.",
    path: ["annualRateBps"]
  })
  .refine(
    (value) =>
      value.kind === "gold" || value.kind === "silver" || value.quantityMilliUnits === undefined,
    { message: "quantityMilliUnits only applies to gold or silver.", path: ["quantityMilliUnits"] }
  )
  .refine((value) => value.kind === "loan_liability" || value.openingValueMinor >= 0, {
    message: "Only a loan_liability may have a negative value.",
    path: ["openingValueMinor"]
  });

export const AssetSchema = z.object({
  id: AssetIdSchema,
  userId: z.string().min(1),
  kind: AssetKindSchema,
  name: z.string().trim().min(1).max(80),
  openedAt: z.coerce.date(),
  maturityAt: z.coerce.date().optional(),
  annualRateBps: z.number().int().min(0).max(100_00).optional(),
  quantityMilliUnits: z.number().int().positive().optional(),
  isClosed: z.boolean(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const ValuationSourceSchema = z.enum(["manual", "maturity_projection", "market_quote"]);

export const CreateValuationSchema = z.object({
  valueMinor: SignedMinorSchema,
  valuedAt: z.coerce.date(),
  source: ValuationSourceSchema.default("manual")
});

export const ValuationSchema = CreateValuationSchema.extend({
  id: z.string().uuid("Valuation id must be a UUID."),
  assetId: AssetIdSchema,
  userId: z.string().min(1),
  createdAt: z.coerce.date()
});

export const ValuationPageSchema = z.object({
  items: z.array(ValuationSchema),
  pageInfo: PageInfoSchema
});

export const NetWorthAccountSchema = z.object({
  accountId: AccountIdSchema,
  name: z.string(),
  balanceMinor: SignedMinorSchema
});

export const NetWorthAssetSchema = z.object({
  assetId: AssetIdSchema,
  name: z.string(),
  kind: AssetKindSchema,
  valueMinor: SignedMinorSchema,
  valuedAt: z.coerce.date().nullable()
});

export const NetWorthSchema = z.object({
  asOf: z.coerce.date(),
  netWorthMinor: SignedMinorSchema,
  accounts: z.array(NetWorthAccountSchema),
  assets: z.array(NetWorthAssetSchema),
  receivables: z.array(NetWorthReceivableSchema).default([])
});

export const MetalRateSchema = z.object({
  priceMicroRupeesPerGram: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  priceMinorPerGram: z.number().int().nonnegative(),
  priceFormatted: z.string(),
  providerAsOf: z.coerce.date()
});

export const MarketRatesSchema = z.object({
  asOf: z.coerce.date(),
  source: z.literal("gold_api"),
  isStale: z.boolean(),
  gold: MetalRateSchema,
  silver: MetalRateSchema
});

export const AssetsOverviewRangeSchema = z.enum(["30d", "90d", "1y", "all"]);

export const AssetsOverviewQuerySchema = z.object({
  range: AssetsOverviewRangeSchema.default("90d")
});

export const AssetOverviewKindBreakdownSchema = z.object({
  kind: AssetKindSchema,
  count: z.number().int().nonnegative(),
  investedCostMinor: SignedMinorSchema,
  currentValueMinor: SignedMinorSchema,
  unrealizedGainMinor: SignedMinorSchema,
  unrealizedGainPct: z.number().nullable(),
  staleCount: z.number().int().nonnegative()
});

export const AssetOverviewHistoryPointSchema = z.object({
  date: z.string(),
  label: z.string(),
  assetsMinor: SignedMinorSchema,
  investedCostMinor: SignedMinorSchema,
  netWorthMinor: SignedMinorSchema
});

export const AssetOverviewItemSchema = z.object({
  asset: AssetSchema,
  currentValueMinor: SignedMinorSchema,
  investedCostMinor: SignedMinorSchema,
  unrealizedGainMinor: SignedMinorSchema,
  unrealizedGainPct: z.number().nullable(),
  valuedAt: z.coerce.date().nullable(),
  latestSource: ValuationSourceSchema.nullable(),
  isStale: z.boolean(),
  sparklineMinor: z.array(SignedMinorSchema)
});

export const AssetsOverviewSummarySchema = z.object({
  netWorthMinor: SignedMinorSchema,
  accountsMinor: SignedMinorSchema,
  receivablesMinor: SignedMinorSchema,
  grossAssetsMinor: SignedMinorSchema,
  liabilitiesMinor: SignedMinorSchema,
  netAssetsMinor: SignedMinorSchema,
  investedCostMinor: SignedMinorSchema,
  unrealizedGainMinor: SignedMinorSchema,
  unrealizedGainPct: z.number().nullable(),
  activeCount: z.number().int().nonnegative(),
  staleCount: z.number().int().nonnegative()
});

export const AssetsOverviewSchema = z.object({
  range: AssetsOverviewRangeSchema,
  asOf: z.coerce.date(),
  netWorth: NetWorthSchema,
  summary: AssetsOverviewSummarySchema,
  byKind: z.array(AssetOverviewKindBreakdownSchema),
  history: z.array(AssetOverviewHistoryPointSchema),
  assets: z.array(AssetOverviewItemSchema)
});

export type AssetKind = z.infer<typeof AssetKindSchema>;
export type AssetId = z.infer<typeof AssetIdSchema>;
export type CreateAsset = z.infer<typeof CreateAssetSchema>;
export type Asset = z.infer<typeof AssetSchema>;
export type ValuationSource = z.infer<typeof ValuationSourceSchema>;
export type CreateValuation = z.infer<typeof CreateValuationSchema>;
export type Valuation = z.infer<typeof ValuationSchema>;
export type ValuationPage = z.infer<typeof ValuationPageSchema>;
export type NetWorthAccount = z.infer<typeof NetWorthAccountSchema>;
export type NetWorthAsset = z.infer<typeof NetWorthAssetSchema>;
export type NetWorth = z.infer<typeof NetWorthSchema>;
export type MetalRate = z.infer<typeof MetalRateSchema>;
export type MarketRates = z.infer<typeof MarketRatesSchema>;
export type AssetsOverviewRange = z.infer<typeof AssetsOverviewRangeSchema>;
export type AssetsOverviewQuery = z.infer<typeof AssetsOverviewQuerySchema>;
export type AssetOverviewKindBreakdown = z.infer<typeof AssetOverviewKindBreakdownSchema>;
export type AssetOverviewHistoryPoint = z.infer<typeof AssetOverviewHistoryPointSchema>;
export type AssetOverviewItem = z.infer<typeof AssetOverviewItemSchema>;
export type AssetsOverviewSummary = z.infer<typeof AssetsOverviewSummarySchema>;
export type AssetsOverview = z.infer<typeof AssetsOverviewSchema>;
