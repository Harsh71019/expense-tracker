import type { ReactNode } from "react";

import { getAccounts } from "@/features/accounts/server/get-accounts";
import { DashboardHome, InsightsHub, getRecentActivity } from "@/features/insights";
import { getInsightsOverview } from "@/features/insights/server/get-insights-overview";
import { getSession } from "@/lib/api/session";

const RECENT_ACTIVITY_LIMIT = 5;

export default async function InsightsPage(): Promise<ReactNode> {
  const [session, overview, accounts, recentActivity] = await Promise.all([
    getSession(),
    getInsightsOverview(),
    getAccounts(),
    getRecentActivity(RECENT_ACTIVITY_LIMIT)
  ]);
  const email = session?.user.email ?? "";

  if (overview !== null) {
    return <InsightsHub email={email} initialOverview={overview} />;
  }

  return (
    <DashboardHome
      email={email}
      initialAccounts={accounts}
      initialRecentActivity={recentActivity}
    />
  );
}
