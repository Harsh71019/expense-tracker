import type { ReactNode } from "react";

import { EmiWorkspace } from "@/features/emis";
import { getEmiOverview } from "@/features/emis/server/get-emis";

export default async function EmisPage(): Promise<ReactNode> {
  const initialOverview = await getEmiOverview();
  return <EmiWorkspace initialOverview={initialOverview} />;
}
