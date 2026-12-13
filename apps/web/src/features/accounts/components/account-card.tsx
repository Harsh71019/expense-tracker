"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type AccountOverviewItem
} from "@treasury-ops/shared";
import {
  Archive,
  ArrowDownLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  CalendarClock,
  Pencil,
  ReceiptText
} from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

import { SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { formatLastActivity, formatShortISTDate, getAccountTypeMeta } from "./account-type-meta";

type AccountCardProps = Readonly<{
  account: AccountOverviewItem;
  onRename: (account: AccountOverviewItem) => void;
  onConfigureCycle: (account: AccountOverviewItem) => void;
  onArchive: (account: AccountOverviewItem) => void;
}>;

export function AccountCard({
  account,
  onRename,
  onConfigureCycle,
  onArchive
}: AccountCardProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const gradientId = useId().replace(/:/g, "");
  const meta = getAccountTypeMeta(account.type);
  const Icon = meta.icon;

  const isNegative = account.balanceMinor < 0;
  const formattedBalance = privacyMode
    ? "₹ ••••••"
    : `${isNegative ? "−" : ""}${formatMinor(Math.abs(account.balanceMinor))}`;
  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const deltaPositive = account.periodNetMinor > 0;
  const deltaNegative = account.periodNetMinor < 0;
  const sparkStroke = deltaPositive
    ? "var(--color-income)"
    : deltaNegative
      ? "var(--color-expense)"
      : meta.color;

  const hasSparklineData = account.sparkline.length >= 2;

  return (
    <SpotlightCard
      spotlightColor={meta.color}
      spotlightSize={320}
      className={`group flex h-full flex-col justify-between gap-4 p-5 transition-all duration-200 ${
        account.isArchived ? "opacity-65" : ""
      }`}
    >
      {/* Top Header: Icon + Name + Type + Share Pill */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl border ${meta.iconBoxClass}`}
          >
            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <Link
              href={`/accounts/${account.id}`}
              className="block truncate text-base font-bold tracking-tight text-foreground transition-colors hover:text-accent"
            >
              {account.name}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-2xs font-semibold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              {account.isArchived ? (
                <span className="inline-flex items-center rounded-full border border-line bg-surface-muted px-2 py-0.5 font-mono text-2xs font-semibold text-foreground-muted">
                  Archived
                </span>
              ) : account.sharePct > 0 ? (
                <span className="tnum font-mono text-2xs text-foreground-muted">
                  {account.sharePct}% {isNegative ? "debt" : "assets"}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Delta Badge */}
        {account.periodNetMinor !== 0 ? (
          <span
            className={`tnum shrink-0 rounded-full px-2.5 py-0.5 font-mono text-2xs font-semibold ${
              deltaPositive ? "bg-income/12 text-income" : "bg-expense/12 text-expense"
            }`}
          >
            {privacyMode
              ? "•••"
              : `${deltaPositive ? "+" : "−"}${formatSignedCompactMinor(Math.abs(account.periodNetMinor))}`}
          </span>
        ) : null}
      </div>

      {/* Balance + Sparkline */}
      <div className="space-y-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
            {isNegative ? "Balance owed" : "Current balance"}
          </p>
          <p
            className={`tnum mt-1 text-2xl font-bold tracking-tight ${
              isNegative ? "text-expense" : "text-foreground"
            }`}
          >
            {formattedBalance}
          </p>
        </div>

        {/* Live Balance Sparkline */}
        <div className="h-12 w-full overflow-hidden rounded-xl border border-line/60 bg-surface-muted/25 px-1 pt-1">
          {privacyMode ? (
            <div className="grid h-full place-items-center font-mono text-2xs text-foreground-muted">
              Sparkline hidden
            </div>
          ) : hasSparklineData ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={account.sparkline} margin={{ top: 2, right: 2, left: 2, bottom: 0 }}>
                <defs>
                  <linearGradient id={`spark-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={sparkStroke} stopOpacity={0.32} />
                    <stop offset="100%" stopColor={sparkStroke} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="balanceMinor"
                  stroke={sparkStroke}
                  strokeWidth={1.75}
                  fill={`url(#spark-${gradientId})`}
                  isAnimationActive={false}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="grid h-full place-items-center font-mono text-2xs text-foreground-muted">
              Flat balance
            </div>
          )}
        </div>

        {/* Period Flow & Activity Meta */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-2xs text-foreground-muted">
          <div className="flex items-center gap-3 font-mono">
            <span className="inline-flex items-center gap-0.5 text-income">
              <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
              {fmtCompact(account.periodInflowMinor)}
            </span>
            <span className="inline-flex items-center gap-0.5 text-expense">
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              {fmtCompact(account.periodOutflowMinor)}
            </span>
          </div>
          <span className="font-mono">
            {account.transactionCount} {account.transactionCount === 1 ? "txn" : "txns"} ·{" "}
            {formatLastActivity(account.lastActivityAt)}
          </span>
        </div>

        {/* Credit Card Billing Intelligence */}
        {account.type === "credit_card" ? (
          account.unpaidBill !== null ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <ReceiptText className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                <span className="truncate text-foreground">
                  Bill due{" "}
                  <strong className="tnum font-semibold text-warning">
                    {fmtCompact(account.unpaidBill.remainingMinor)}
                  </strong>{" "}
                  by {formatShortISTDate(account.unpaidBill.dueDate)}
                </span>
              </div>
              <Link
                href="/bills"
                className="shrink-0 font-mono text-2xs font-semibold text-warning hover:underline"
              >
                Bills →
              </Link>
            </div>
          ) : account.creditCardConfig !== undefined ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/40 px-3 py-2 font-mono text-2xs text-foreground-muted">
              <span className="inline-flex items-center gap-1.5 truncate">
                <CalendarClock className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                Stmt day {account.creditCardConfig.statementDay} · Due day{" "}
                {account.creditCardConfig.dueDay}
              </span>
              <span className="shrink-0 text-foreground">
                Next {formatShortISTDate(account.creditCardConfig.nextStatementAt)}
              </span>
            </div>
          ) : !account.isArchived ? (
            <button
              type="button"
              onClick={() => onConfigureCycle(account)}
              className="flex w-full items-center justify-between rounded-xl border border-dashed border-line-strong bg-surface-muted/25 px-3 py-2 font-mono text-2xs text-foreground-muted transition-colors hover:border-accent hover:text-foreground"
            >
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Set billing cycle for auto-bills
              </span>
              <span className="text-accent">Configure →</span>
            </button>
          ) : null
        ) : null}
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 border-t border-line/80 pt-3">
        <Link
          href={`/accounts/${account.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-colors hover:text-accent-strong"
        >
          Inspect
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>

        <div className="flex items-center gap-1">
          {!account.isArchived ? (
            <>
              <Link
                href={`/transfers?from=${account.id}`}
                title="Transfer from this account"
                aria-label={`Transfer from ${account.name}`}
                className="grid h-8 w-8 place-items-center rounded-full border border-transparent text-foreground-muted transition-colors hover:border-line hover:bg-surface-muted/60 hover:text-foreground"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => onRename(account)}
                title="Rename account"
                aria-label={`Rename ${account.name}`}
                className="grid h-8 w-8 place-items-center rounded-full border border-transparent text-foreground-muted transition-colors hover:border-line hover:bg-surface-muted/60 hover:text-foreground"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {account.type === "credit_card" ? (
                <button
                  type="button"
                  onClick={() => onConfigureCycle(account)}
                  title="Edit billing cycle"
                  aria-label={`Edit billing cycle for ${account.name}`}
                  className="grid h-8 w-8 place-items-center rounded-full border border-transparent text-foreground-muted transition-colors hover:border-line hover:bg-surface-muted/60 hover:text-foreground"
                >
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onArchive(account)}
                title="Archive account"
                aria-label={`Archive ${account.name}`}
                className="grid h-8 w-8 place-items-center rounded-full border border-transparent text-foreground-muted transition-colors hover:border-expense/30 hover:bg-expense/10 hover:text-expense"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      </div>
    </SpotlightCard>
  );
}
