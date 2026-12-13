import type { ReactNode } from "react";

import { AccountsWorkspace } from "@/features/accounts";
import { getAccountsOverview } from "@/features/accounts/server/get-accounts-overview";

export default async function AccountsPage(): Promise<ReactNode> {
  const initialOverview = await getAccountsOverview("30d", false);
  return <AccountsWorkspace initialOverview={initialOverview} />;
}
