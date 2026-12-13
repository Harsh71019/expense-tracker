import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { getApiKeys } from "@/features/api-keys";

function keyCountLabel(count: number): string {
  if (count === 0) {
    return "No API keys yet";
  }
  return count === 1 ? "1 active key" : `${count} active keys`;
}

export async function DeveloperAccessSection(): Promise<ReactNode> {
  const apiKeys = await getApiKeys();
  const activeCount = apiKeys.filter((key) => key.enabled).length;
  const totalCount = apiKeys.length;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Developer Access
          </span>
          <ShieldCheck className="h-4 w-4 text-accent" aria-hidden={true} />
        </div>
        <h2 className="mt-2 text-lg font-bold tracking-tight text-foreground">
          Automation credentials
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-foreground-muted">
          Scoped, revocable tokens for n8n bank-email ingestion, CLI sync, and personal scripts.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="tnum rounded-full border border-income/25 bg-income/10 px-2.5 py-0.5 font-mono text-2xs font-semibold text-income">
            {activeCount} active
          </span>
          <span className="tnum rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs text-foreground-muted">
            {totalCount} total
          </span>
        </div>
      </SpotlightCard>

      <SpotlightCard spotlightColor="var(--color-accent)" className="p-0">
        <Link
          href="/settings/api-keys"
          className="flex h-full items-center justify-between gap-4 rounded-3xl p-5 transition-colors hover:bg-surface-muted/35 sm:p-6"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line bg-accent-glow/60 text-accent">
              <KeyRound className="h-5 w-5" aria-hidden={true} />
            </span>
            <div className="min-w-0">
              <p className="text-base font-semibold text-foreground">Manage API keys</p>
              <p className="tnum truncate text-xs text-foreground-muted">
                {keyCountLabel(activeCount)}
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-foreground-muted" aria-hidden={true} />
        </Link>
      </SpotlightCard>
    </div>
  );
}
