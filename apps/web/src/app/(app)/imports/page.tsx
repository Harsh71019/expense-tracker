import dynamic from "next/dynamic";
import type { ReactNode } from "react";

import { getImportBatches } from "@/features/imports/server/get-import-batches";
import { getImportsOverview } from "@/features/imports/server/get-imports-overview";

const ImportWizard = dynamic(() =>
  import("@/features/imports/components/import-wizard").then(
    (importsFeature) => importsFeature.ImportWizard
  )
);

export default async function ImportsPage(): Promise<ReactNode> {
  const overview = await getImportsOverview();
  const batches = overview !== null ? overview.batches : await getImportBatches();
  return <ImportWizard initialBatches={batches} initialOverview={overview} />;
}
