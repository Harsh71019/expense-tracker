import {
  EmiOverviewSchema,
  EmiPlanDetailSchema,
  EmiPlanPageSchema,
  EmiSummarySchema,
  type EmiOverview,
  type EmiPlanDetail,
  type EmiPlanPage,
  type EmiSummary,
  type ListEmiPlansQuery
} from "@treasury-ops/shared";
import { cache } from "react";

import { getServerApiClient } from "@/lib/api/server";

const EMPTY_PAGE: EmiPlanPage = {
  items: [],
  pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
};

const EMPTY_SUMMARY: EmiSummary = {
  totalActivePlans: 0,
  totalCompletedPlans: 0,
  totalCancelledPlans: 0,
  totalObservedInstallments: 0,
  totalOriginalPrincipalMinor: 0,
  totalBilledPrincipalMinor: 0,
  totalBilledInterestMinor: 0,
  totalRemainingPrincipalMinor: 0,
  upcomingInstallmentsCount: 0,
  nextExpectedTotalMinor: 0,
  byAccount: []
};

export const getEmiPlans = cache(
  async (query: Partial<ListEmiPlansQuery> = {}): Promise<EmiPlanPage> => {
    try {
      const client = await getServerApiClient();
      const result = await client.GET("/v1/emis", {
        params: {
          query: {
            limit: query.limit ?? 50,
            ...(query.accountId === undefined ? {} : { accountId: query.accountId }),
            ...(query.status === undefined ? {} : { status: query.status }),
            ...(query.cursor === undefined ? {} : { cursor: query.cursor })
          }
        }
      });
      const parsed = EmiPlanPageSchema.safeParse(result.data);
      return parsed.success ? parsed.data : EMPTY_PAGE;
    } catch {
      return EMPTY_PAGE;
    }
  }
);

export const getEmiOverview = cache(async (): Promise<EmiOverview | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/emis/overview");
    const parsed = EmiOverviewSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});

export const getEmiSummary = cache(async (): Promise<EmiSummary> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/emis/summary");
    const parsed = EmiSummarySchema.safeParse(result.data);
    return parsed.success ? parsed.data : EMPTY_SUMMARY;
  } catch {
    return EMPTY_SUMMARY;
  }
});

export const getEmiPlanDetail = cache(async (emiId: string): Promise<EmiPlanDetail | null> => {
  try {
    const client = await getServerApiClient();
    const result = await client.GET("/v1/emis/{emiId}", {
      params: { path: { emiId } }
    });
    const parsed = EmiPlanDetailSchema.safeParse(result.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
});
