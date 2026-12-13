import type { ReactNode } from "react";

import { TransferList } from "@/features/transfers";
import { getTransferPage } from "@/features/transfers/server/get-transfer-page";
import { getTransfersOverview } from "@/features/transfers/server/get-transfers-overview";

export default async function TransfersPage(): Promise<ReactNode> {
  const [initialPage, initialOverview] = await Promise.all([
    getTransferPage(),
    getTransfersOverview("30d")
  ]);
  return <TransferList initialPage={initialPage} initialOverview={initialOverview} />;
}
