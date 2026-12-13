import type { ReactNode } from "react";

import { AssetManager } from "@/features/assets";
import { getAssets } from "@/features/assets/server/get-assets";
import { getAssetsOverview } from "@/features/assets/server/get-assets-overview";
import { getNetWorth } from "@/features/net-worth/server/get-net-worth";

export default async function AssetsPage(): Promise<ReactNode> {
  const overview = await getAssetsOverview("90d");
  if (overview !== null) {
    return (
      <AssetManager
        initialAssets={overview.assets.map((item) => item.asset)}
        initialNetWorth={overview.netWorth}
        initialOverview={overview}
      />
    );
  }

  const [assets, netWorth] = await Promise.all([getAssets(), getNetWorth()]);
  return <AssetManager initialAssets={assets} initialNetWorth={netWorth} initialOverview={null} />;
}
