import type { AccountType } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";

import { ACCOUNT_TYPE_META } from "./create-account-sheet";

const STARTER_KINDS: readonly AccountType[] = ["bank", "credit_card", "cash", "investment"];

type ZeroStateProps = Readonly<{
  onOpenCreate: (type: AccountType) => void;
}>;

export function ZeroState({ onOpenCreate }: ZeroStateProps): ReactNode {
  return (
    <SpotlightCard
      spotlightColor="var(--color-accent)"
      spotlightSize={560}
      hoverable={false}
      className="p-6 text-center sm:p-16"
    >
      <span
        className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-64 w-64 rounded-full bg-accent-glow blur-3xl"
        aria-hidden="true"
      />
      <div className="relative">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-accent font-mono text-3xl font-bold text-accent-foreground shadow-glow-strong">
          ₹
        </div>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-foreground">
          Let&apos;s set up your first account
        </h2>
        <p className="mx-auto mt-2.5 max-w-md text-sm text-foreground-muted">
          An account is where your money lives — a bank, a card, cash, a wallet. Every transaction
          you add lands in one. Create your first to get going.
        </p>
        <div className="mx-auto mt-6 flex max-w-[300px] flex-col gap-2.5">
          {STARTER_KINDS.map((value) => {
            const meta = ACCOUNT_TYPE_META.find((entry) => entry.value === value);
            if (meta === undefined) return null;
            return (
              <button
                key={value}
                type="button"
                onClick={() => onOpenCreate(value)}
                className="flex min-h-11 items-center gap-3 rounded-2xl border border-line bg-surface-muted/45 px-4 py-3.5 text-left backdrop-blur-sm transition-colors duration-150 hover:border-accent/50 hover:bg-surface-muted/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="text-lg leading-none">{meta.icon}</span>
                <span className="text-sm font-semibold text-foreground">
                  {value === "investment" ? "Investment" : meta.label}
                </span>
                <span className="flex-1" aria-hidden="true" />
                <span className="font-mono text-sm text-accent" aria-hidden="true">
                  →
                </span>
              </button>
            );
          })}
        </div>

        {/* Salary is the other half of the foundation — a quiet secondary CTA,
            not a competing primary action. */}
        <p className="mt-6 text-xs text-foreground-muted">
          Already know your income?{" "}
          <Link
            href="/settings?tab=income"
            className="font-semibold text-accent underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Set up your salary &amp; work profile
          </Link>{" "}
          or run the{" "}
          <Link
            href="/onboarding"
            className="font-semibold text-accent underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Readiness Diagnostic
          </Link>{" "}
          to complete your setup.
        </p>
      </div>
    </SpotlightCard>
  );
}
