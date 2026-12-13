"use client";

import type {
  Account,
  AccountInsights,
  AccountInsightsRange,
  Category,
  TransactionPage
} from "@treasury-ops/shared";
import { ArrowDownLeft, ArrowUpRight, Copy, Hash, Plus, Scale } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";

import { BorderGlow, CountUp, RubberSegment, SpotlightCard } from "@/components/bits";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Money, SignedMoney } from "@/components/ui/money";
import { CreateTxnSheet } from "@/features/transactions";
import { toast } from "@/lib/toast";

import { AccountBalanceChart } from "./account-balance-chart";
import { AccountCashflowChart } from "./account-cashflow-chart";
import { AccountSpendingBreakdown } from "./account-spending-breakdown";
import { AccountTransactionLedger } from "./account-transaction-ledger";
import { getAccountTypeMeta } from "./account-type-meta";

const RANGE_OPTIONS: readonly Readonly<{ value: AccountInsightsRange; label: string }>[] = [
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
  { value: "1y", label: "1Y" },
  { value: "all", label: "All" }
];

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

type AccountDetailProps = Readonly<{
  account: Account;
  insights: AccountInsights;
  initialTransactions: TransactionPage;
  initialAccounts: Account[];
  initialCategories: Category[];
}>;

export function AccountDetail({
  account,
  insights,
  initialTransactions,
  initialAccounts,
  initialCategories
}: AccountDetailProps): ReactNode {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const meta = getAccountTypeMeta(account.type);
  const TypeIcon = meta.icon;

  async function copyAccountId(): Promise<void> {
    try {
      await navigator.clipboard.writeText(account.id);
      toast.success("Account ID copied");
    } catch {
      toast.error("Could not copy this account ID");
    }
  }

  function closeCreate(): void {
    setCreateOpen(false);
    router.refresh();
  }

  return (
    <div className="space-y-7 pb-12 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs items={[{ label: "Accounts", href: "/accounts" }, { label: account.name }]} />
        <Link
          href="/accounts"
          className="hidden min-h-11 items-center rounded-lg px-3 text-xs font-semibold text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:inline-flex"
        >
          ← Back to all accounts
        </Link>
      </div>

      <BorderGlow glowColor={meta.color}>
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex min-w-0 items-start gap-4">
            <span
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border shadow-xs ${meta.iconBoxClass}`}
              aria-hidden="true"
            >
              <TypeIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {account.name}
                </h1>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-2xs font-bold tracking-wider uppercase ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
                {account.isArchived ? (
                  <span className="rounded-full border border-warning/30 bg-warning/10 px-2.5 py-0.5 font-mono text-2xs font-bold tracking-wider text-warning uppercase">
                    Archived
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-2.5 py-0.5 font-mono text-2xs text-foreground-muted">
                    <span className="live-dot text-income" aria-hidden="true" />
                    Active
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-foreground-muted">
                Opened {dateFormatter.format(account.createdAt)} · {account.currency}
              </p>
            </div>
          </div>

          {account.isArchived ? null : (
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="w-full rounded-full lg:w-auto"
            >
              <Plus size={16} className="mr-1.5 inline" /> Add transaction
            </Button>
          )}
        </div>

        <div className="grid gap-5 border-t border-line bg-surface-muted/40 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:p-6">
          <div>
            <p className="font-mono text-2xs font-bold tracking-[0.16em] text-accent uppercase">
              Current balance
            </p>
            <div className="mt-1.5">
              <SignedMoney minor={account.balanceMinor} size="hero" />
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:text-right">
            <div>
              <dt className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
                Opening
              </dt>
              <dd className="mt-1">
                <SignedMoney minor={account.openingBalanceMinor} size="sm" />
              </dd>
            </div>
            <div>
              <dt className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
                Updated
              </dt>
              <dd className="mt-1 text-sm font-semibold text-foreground">
                {dateFormatter.format(account.updatedAt)}
              </dd>
            </div>
            {account.creditCardConfig === undefined ? null : (
              <>
                <div>
                  <dt className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
                    Statement day
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {account.creditCardConfig.statementDay}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
                    Next statement
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {dateFormatter.format(account.creditCardConfig.nextStatementAt)}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>
      </BorderGlow>

      <section aria-labelledby="account-range-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-2xs font-bold tracking-[0.2em] text-accent uppercase">
              Account movement
            </p>
            <h2 id="account-range-heading" className="mt-1 text-xl font-bold text-foreground">
              Statement analysis
            </h2>
          </div>
          <RubberSegment<AccountInsightsRange>
            ariaLabel="Account insight range"
            size="md"
            value={insights.range}
            options={RANGE_OPTIONS}
            onChange={(next) => {
              router.push(`/accounts/${account.id}?range=${next}`, { scroll: false });
            }}
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <SpotlightCard
            spotlightColor="var(--color-income)"
            spotlightSize={280}
            className="flex flex-col justify-between gap-3 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-income uppercase">
                Money in
              </span>
              <ArrowDownLeft className="h-4 w-4 text-income" aria-hidden="true" />
            </div>
            <div>
              <Money minor={insights.summary.incomeMinor} variant="income" signed size="lg" />
              <p className="mt-1 text-2xs text-foreground-muted">Credits recorded in window</p>
            </div>
          </SpotlightCard>

          <SpotlightCard
            spotlightColor="var(--color-expense)"
            spotlightSize={280}
            className="flex flex-col justify-between gap-3 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-expense uppercase">
                Money out
              </span>
              <ArrowUpRight className="h-4 w-4 text-expense" aria-hidden="true" />
            </div>
            <div>
              <Money minor={insights.summary.expenseMinor} variant="expense" signed size="lg" />
              <p className="mt-1 text-2xs text-foreground-muted">Debits recorded in window</p>
            </div>
          </SpotlightCard>

          <SpotlightCard
            spotlightColor="var(--color-chart-1)"
            spotlightSize={280}
            className="flex flex-col justify-between gap-3 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
                Net movement
              </span>
              <Scale className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            <div>
              <SignedMoney minor={insights.summary.netMinor} size="lg" />
              <p className="mt-1 text-2xs text-foreground-muted">Net balance delta in window</p>
            </div>
          </SpotlightCard>

          <SpotlightCard
            spotlightColor="var(--color-accent)"
            spotlightSize={280}
            className="flex flex-col justify-between gap-3 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
                Ledger entries
              </span>
              <Hash className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            <div>
              <p className="tnum text-2xl font-bold tracking-tight text-foreground">
                <CountUp value={insights.summary.transactionCount} />
              </p>
              <p className="mt-1 text-2xs text-foreground-muted">Posted rows matching range</p>
            </div>
          </SpotlightCard>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.8fr)]">
        <SpotlightCard
          as="section"
          aria-labelledby="balance-trace-title"
          spotlightColor="var(--color-chart-1)"
          spotlightSize={440}
          className="p-5 sm:p-6"
        >
          <div className="mb-4">
            <p className="font-mono text-2xs font-bold tracking-wider text-accent uppercase">
              Balance trace
            </p>
            <h2 id="balance-trace-title" className="mt-1 text-base font-bold text-foreground">
              Running balance
            </h2>
          </div>
          <AccountBalanceChart points={insights.balanceSeries} />
        </SpotlightCard>

        <SpotlightCard
          as="section"
          aria-labelledby="spending-mix-title"
          spotlightColor="var(--color-chart-3)"
          spotlightSize={420}
          className="p-5 sm:p-6"
        >
          <p className="font-mono text-2xs font-bold tracking-wider text-accent uppercase">
            Consumption
          </p>
          <h2 id="spending-mix-title" className="mt-1 text-base font-bold text-foreground">
            Spending mix
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
            Transfers, reversals, and asset funding are excluded.
          </p>
          <div className="mt-5">
            <AccountSpendingBreakdown items={insights.spendingByCategory} />
          </div>
        </SpotlightCard>
      </div>

      <SpotlightCard
        as="section"
        aria-labelledby="cash-movement-title"
        spotlightColor="var(--color-income)"
        spotlightSize={460}
        className="p-5 sm:p-6"
      >
        <p className="font-mono text-2xs font-bold tracking-wider text-accent uppercase">
          Physical movement
        </p>
        <h2 id="cash-movement-title" className="mt-1 text-base font-bold text-foreground">
          Money in versus money out
        </h2>
        <p className="mt-1 text-xs text-foreground-muted">
          Reversal entries remain visible so net movement reconciles with the ledger.
        </p>
        <div className="mt-4">
          <AccountCashflowChart points={insights.cashflowSeries} />
        </div>
      </SpotlightCard>

      <SpotlightCard as="section" hoverable={false} className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
              Account ID
            </p>
            <code className="mt-1 block max-w-full overflow-hidden text-ellipsis font-mono text-xs text-foreground">
              {account.id}
            </code>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => void copyAccountId()}>
            <Copy size={13} className="mr-1.5 inline" /> Copy ID
          </Button>
        </div>
      </SpotlightCard>

      <AccountTransactionLedger
        account={account}
        initialPage={initialTransactions}
        initialAccounts={initialAccounts}
        initialCategories={initialCategories}
      />

      {createOpen ? <CreateTxnSheet onClose={closeCreate} initialAccountId={account.id} /> : null}
    </div>
  );
}
