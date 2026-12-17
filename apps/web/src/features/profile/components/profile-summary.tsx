import type { ProfileOverview, UserProfile } from "@treasury-ops/shared";
import { BadgeCheck, Calendar, Globe, Landmark, Repeat, KeyRound, ReceiptText } from "lucide-react";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";

import { formatIstDate, formatIstDateTime } from "../model/formatters";

function initials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0];
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] : parts[0]?.[1];
  const fromName = `${first ?? ""}${last ?? ""}`.toUpperCase();
  if (fromName.length > 0) {
    return fromName;
  }
  return (email.split("@")[0] ?? "?").slice(0, 2).toUpperCase();
}

export interface ProfileSummaryProps {
  readonly profile: UserProfile | null;
  readonly overview?: ProfileOverview | null;
  readonly email: string;
  readonly emailVerified?: boolean;
  readonly memberSince?: Date | null;
  readonly action?: ReactNode;
}

export function ProfileSummary({
  profile,
  overview = null,
  email,
  emailVerified = false,
  memberSince = null,
  action
}: ProfileSummaryProps): ReactNode {
  const displayName = profile?.displayName ?? (email ? email : "Profile unavailable");
  const joinedDate = memberSince ?? profile?.createdAt ?? null;

  return (
    <SpotlightCard
      as="article"
      aria-label="Profile summary"
      className="flex flex-col gap-5 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent font-mono text-lg font-black text-accent-foreground shadow-glow sm:h-16 sm:w-16 sm:text-xl"
          >
            {initials(profile?.displayName ?? "", email)}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
                {displayName}
              </h2>
              {emailVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-income/25 bg-income/10 px-2.5 py-0.5 font-mono text-2xs font-semibold text-income">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-sm text-foreground-muted">{email}</p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {joinedDate === null ? null : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs text-foreground-muted">
                  <Calendar className="h-3 w-3 text-accent" aria-hidden="true" />
                  Member since {formatIstDate(joinedDate)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs text-foreground-muted">
                <Globe className="h-3 w-3 text-accent" aria-hidden="true" />
                INR (₹) · {profile?.locale ?? "en-IN"} · {profile?.timezone ?? "Asia/Kolkata"}
              </span>
            </div>
          </div>
        </div>

        {action === undefined ? null : <div className="shrink-0">{action}</div>}
      </div>

      {overview === null ? null : (
        <div className="border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Workspace snapshot
            </p>
            {overview.lastTransactionAt === null ? (
              <span className="font-mono text-2xs text-foreground-muted">
                No transactions logged yet
              </span>
            ) : (
              <span className="tnum font-mono text-2xs text-foreground-muted">
                Last ledger entry · {formatIstDateTime(overview.lastTransactionAt)} IST
              </span>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-line bg-surface-muted/40 px-3.5 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-2xs text-foreground-muted">
                <Landmark className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Accounts
              </dt>
              <dd className="tnum mt-1 font-mono text-lg font-bold text-foreground">
                {overview.accountCount}
              </dd>
            </div>

            <div className="rounded-2xl border border-line bg-surface-muted/40 px-3.5 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-2xs text-foreground-muted">
                <ReceiptText className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Transactions
              </dt>
              <dd className="tnum mt-1 font-mono text-lg font-bold text-foreground">
                {overview.transactionCount.toLocaleString("en-IN")}
              </dd>
            </div>

            <div className="rounded-2xl border border-line bg-surface-muted/40 px-3.5 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-2xs text-foreground-muted">
                <Repeat className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Recurring
              </dt>
              <dd className="tnum mt-1 font-mono text-lg font-bold text-foreground">
                {overview.activeRecurringCount}
              </dd>
            </div>

            <div className="rounded-2xl border border-line bg-surface-muted/40 px-3.5 py-3">
              <dt className="flex items-center gap-1.5 font-mono text-2xs text-foreground-muted">
                <KeyRound className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                API keys
              </dt>
              <dd className="tnum mt-1 font-mono text-lg font-bold text-foreground">
                {overview.activeApiKeyCount}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </SpotlightCard>
  );
}
