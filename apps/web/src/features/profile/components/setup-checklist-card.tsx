import type { ProfileSetupStatus } from "@treasury-ops/shared";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";

interface ChecklistItem {
  readonly key: keyof ProfileSetupStatus;
  readonly label: string;
  readonly description: string;
  readonly href: string;
}

const CHECKLIST_ITEMS: readonly ChecklistItem[] = [
  {
    key: "hasIncomeProfile",
    label: "Income & work profile",
    description: "Salary baseline, credit day, and work hours",
    href: "/settings?tab=income"
  },
  {
    key: "hasProtectionProfile",
    label: "Protection & debt",
    description: "Term life, health cover, and declared debts",
    href: "/settings?tab=protection"
  },
  {
    key: "hasEmergencyReserves",
    label: "Emergency reserves",
    description: "Liquid reserve sources for runway calculations",
    href: "/settings?tab=reserves"
  },
  {
    key: "hasApiKeys",
    label: "Automation API keys",
    description: "Scoped tokens for n8n ingestion and scripts",
    href: "/settings?tab=api-keys"
  }
];

export function SetupChecklistCard({
  setup
}: Readonly<{ setup: ProfileSetupStatus | null }>): ReactNode {
  if (setup === null) {
    return null;
  }

  const completedCount = CHECKLIST_ITEMS.filter((item) => setup[item.key]).length;

  return (
    <SpotlightCard as="section" hoverable={false} className="flex h-full flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Workspace setup
          </p>
          <h2 className="mt-1 text-base font-bold tracking-tight text-foreground">
            Financial readiness checklist
          </h2>
        </div>
        <span className="tnum shrink-0 rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs font-semibold text-foreground-muted">
          {completedCount}/{CHECKLIST_ITEMS.length} configured
        </span>
      </div>

      <ul className="space-y-2">
        {CHECKLIST_ITEMS.map((item) => {
          const done = setup[item.key];
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/35 px-3.5 py-2.5 transition-colors hover:border-accent/40 hover:bg-surface-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-income" aria-hidden="true" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-foreground-muted" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{item.label}</p>
                    <p className="truncate text-xs text-foreground-muted">{item.description}</p>
                  </div>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 font-mono text-2xs text-foreground-muted">
                  {done ? "Ready" : "Set up"}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </SpotlightCard>
  );
}
