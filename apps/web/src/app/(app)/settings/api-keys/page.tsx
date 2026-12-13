import type { ReactNode } from "react";

import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PageShell } from "@/components/ui/page-shell";
import { ApiKeyManager, getApiKeys } from "@/features/api-keys";

export default async function ApiKeysPage(): Promise<ReactNode> {
  return (
    <PageShell width="standard" className="animate-fade-in">
      <Breadcrumbs
        items={[{ label: "Settings", href: "/settings?tab=api-keys" }, { label: "API keys" }]}
      />
      <ApiKeyManager initialApiKeys={await getApiKeys()} />
    </PageShell>
  );
}
