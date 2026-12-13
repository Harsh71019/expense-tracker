import { ArrowLeftRight, ListFilter } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BorderGlow } from "@/components/bits";
import { PageShell } from "@/components/ui/page-shell";
import { QuickAddForm } from "@/features/quick-add";
import { getQuickPresets } from "@/features/quick-add/server/get-quick-presets";

export default async function AddTransactionPage(): Promise<ReactNode> {
  const initialPresets = await getQuickPresets();

  return (
    <PageShell width="narrow" className="space-y-5 animate-fade-in">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Ledger / add
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Add transaction
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/transactions"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/45 px-3.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              <ListFilter className="h-3.5 w-3.5 text-accent" />
              Ledger
            </Link>
            <Link
              href="/transfers"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/40"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Transfer between accounts
            </Link>
          </div>
        </div>
      </BorderGlow>

      <QuickAddForm initialPresets={initialPresets} />
    </PageShell>
  );
}
