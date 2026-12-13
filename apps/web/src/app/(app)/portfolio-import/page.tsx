import type { ReactNode } from "react";

import { getAssets } from "@/features/assets/server/get-assets";
import { PortfolioImportWizard } from "@/features/portfolio-imports";

export default async function PortfolioImportPage(): Promise<ReactNode> {
  const assets = await getAssets();
  return <PortfolioImportWizard userAssets={assets} />;
}
