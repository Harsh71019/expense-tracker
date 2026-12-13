"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type EmiPlanDetail as EmiPlanDetailData,
  type EmiPlanStatus,
  type Transaction
} from "@treasury-ops/shared";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Pencil,
  Percent,
  Plus
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { BlurText, BorderGlow, CountUp, SpotlightCard } from "@/components/bits";
import { ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import { toast } from "@/lib/toast";

import { useDeleteEmiInstallment } from "../hooks/use-emi-mutations";
import { useEmiPlanDetail } from "../hooks/use-emis";
import { EditEmiPlanSheet } from "./edit-emi-plan-sheet";
import { RecordEmiInstallmentSheet } from "./record-emi-installment-sheet";

const STATUS_BADGE: Record<
  EmiPlanStatus,
  Readonly<{ label: string; variant: "accent" | "success" | "reversed" }>
> = {
  active: { label: "Active", variant: "accent" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "reversed" }
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

function LinkedTxnBox({
  label,
  txn,
  emptyText,
  privacyMode
}: Readonly<{
  label: string;
  txn: Transaction | null;
  emptyText: string;
  privacyMode: boolean;
}>): ReactNode {
  return (
    <SpotlightCard spotlightColor="var(--color-chart-2)" spotlightSize={240} className="p-4">
      <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
        {label}
      </p>
      {txn !== null ? (
        <div className="mt-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/transactions/${txn.id}`}
              className="block truncate text-sm font-semibold text-foreground hover:text-accent"
            >
              {txn.description}
            </Link>
            <p className="mt-0.5 text-xs text-foreground-muted">{formatDate(txn.occurredAt)}</p>
          </div>
          <span className="tnum shrink-0 font-mono text-sm font-bold text-foreground">
            {privacyMode ? "₹ ••••" : formatMinor(txn.amountMinor)}
          </span>
        </div>
      ) : (
        <p className="mt-2 text-xs text-foreground-muted">{emptyText}</p>
      )}
    </SpotlightCard>
  );
}

export function EmiPlanDetail({
  initialDetail
}: Readonly<{ initialDetail: EmiPlanDetailData }>): ReactNode {
  const { privacyMode } = usePrivacy();
  const detailQuery = useEmiPlanDetail(initialDetail.plan.id, initialDetail);
  const detail = detailQuery.data ?? initialDetail;
  const { plan, account, purchaseTransaction, conversionCreditTransaction, installments } = detail;
  const nextExpected = detail.nextExpectedInstallment;
  const badge = STATUS_BADGE[plan.status];

  const [editOpen, setEditOpen] = useState(false);
  const [installmentOpen, setInstallmentOpen] = useState(false);
  const deleteInstallment = useDeleteEmiInstallment();

  const fmt = (minor: number): string => (privacyMode ? "₹ ••••" : formatMinor(minor));
  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const defaultNextNumber =
    nextExpected?.installmentNumber ??
    Math.min(plan.totalInstallments, plan.observedInstallmentsCount + 1);

  const progressPct =
    plan.totalInstallments > 0
      ? Math.min(100, Math.round((plan.observedInstallmentsCount / plan.totalInstallments) * 100))
      : 0;

  const chartData = installments.map((item) => ({
    label: `#${item.installmentNumber}`,
    principalMinor: item.principalMinor,
    interestMinor: item.interestMinor
  }));

  async function handleUnlinkInstallment(installmentId: string, num: number): Promise<void> {
    try {
      await deleteInstallment.mutateAsync({ emiId: plan.id, installmentId });
      toast.success(`Installment #${num} unlinked (ledger entries preserved)`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Could not unlink installment.");
    }
  }

  return (
    <section className="flex flex-col gap-6 pt-2 animate-fade-in">
      {/* Compact Top Control Bar */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/emis"
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              EMI Plans
            </Link>
            <Link
              href={`/accounts/${account.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/40 px-3 py-1 font-mono text-2xs text-foreground-muted transition-colors hover:border-accent/40 hover:text-foreground"
            >
              {account.name} ·{" "}
              {privacyMode ? "₹ ••••" : formatSignedCompactMinor(account.balanceMinor)}
            </Link>
            <Badge variant={badge.variant} pulse={plan.status === "active"}>
              {badge.label}
            </Badge>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            <BlurText text={plan.name} />
          </h1>
          <p className="text-xs text-foreground-muted">
            {plan.merchantName !== null ? `${plan.merchantName} · ` : ""}
            {plan.observedInstallmentsCount} of {plan.totalInstallments} installments observed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Edit plan</span>
          </Button>
          {plan.observedInstallmentsCount < plan.totalInstallments ? (
            <Button type="button" size="sm" onClick={() => setInstallmentOpen(true)}>
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Link installment</span>
            </Button>
          ) : null}
        </div>
      </header>

      {/* 4 Accountability KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={260} className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Remaining Principal
            </span>
            <CreditCard className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="tnum mt-2 text-2xl font-bold text-foreground">
            {privacyMode ? (
              "₹ ••••"
            ) : (
              <CountUp
                value={plan.remainingPrincipalMinor}
                format={(v) => formatSignedCompactMinor(Math.round(v))}
              />
            )}
          </p>
          <p className="mt-1 text-2xs text-foreground-muted">Counted within card liability</p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-chart-3)" spotlightSize={260} className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Original Principal
            </span>
            <CalendarClock className="h-4 w-4 text-foreground-muted" aria-hidden="true" />
          </div>
          <p className="tnum mt-2 text-2xl font-bold text-foreground">
            {privacyMode ? (
              "₹ ••••"
            ) : (
              <CountUp
                value={plan.originalPrincipalMinor}
                format={(v) => formatSignedCompactMinor(Math.round(v))}
              />
            )}
          </p>
          <p className="mt-1 text-2xs text-foreground-muted">
            {plan.totalInstallments} total installments
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-income)" spotlightSize={260} className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Billed Principal
            </span>
            <CheckCircle2 className="h-4 w-4 text-income" aria-hidden="true" />
          </div>
          <p className="tnum mt-2 text-2xl font-bold text-income">
            {privacyMode ? (
              "₹ ••••"
            ) : (
              <CountUp
                value={plan.billedPrincipalMinor}
                format={(v) => formatSignedCompactMinor(Math.round(v))}
              />
            )}
          </p>
          <p className="mt-1 text-2xs text-foreground-muted">
            {progressPct}% ({plan.observedInstallmentsCount}/{plan.totalInstallments}) observed
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-expense)" spotlightSize={260} className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Billed Interest
            </span>
            <Percent className="h-4 w-4 text-expense" aria-hidden="true" />
          </div>
          <p className="tnum mt-2 text-2xl font-bold text-foreground">
            {privacyMode ? (
              "₹ ••••"
            ) : (
              <CountUp
                value={plan.billedInterestMinor}
                format={(v) => formatSignedCompactMinor(Math.round(v))}
              />
            )}
          </p>
          <p className="mt-1 text-2xs text-foreground-muted">
            {plan.interestRateBps !== null
              ? `${(plan.interestRateBps / 100).toFixed(2)}% p.a.`
              : "Rate not set"}
          </p>
        </SpotlightCard>
      </div>

      {/* Linked Entries */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <LinkedTxnBox
          label="Original purchase entry"
          txn={purchaseTransaction}
          emptyText="Not linked yet — use Edit plan to attach the posted purchase transaction."
          privacyMode={privacyMode}
        />
        <LinkedTxnBox
          label="Conversion credit entry"
          txn={conversionCreditTransaction}
          emptyText="Not linked yet — attach the card conversion credit if your bank reversed the original charge."
          privacyMode={privacyMode}
        />
      </div>

      {/* Next Expected Installment Banner */}
      {nextExpected !== null ? (
        <BorderGlow glowColor="var(--color-chart-1)">
          <div className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
                  Upcoming · Not Yet Posted
                </p>
                <h2 className="mt-1 text-base font-bold text-foreground">
                  Next expected installment (#{nextExpected.installmentNumber} of{" "}
                  {plan.totalInstallments})
                </h2>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  Shown separately from posted activity so unbilled installments are never confused
                  with ledger entries.
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => setInstallmentOpen(true)}>
                Link posted #{nextExpected.installmentNumber}
              </Button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <p className="font-mono text-2xs tracking-wider text-foreground-muted uppercase">
                  Expected date
                </p>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {nextExpected.expectedDate !== null
                    ? formatDate(nextExpected.expectedDate)
                    : "TBD"}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xs tracking-wider text-foreground-muted uppercase">
                  Expected principal
                </p>
                <p className="tnum mt-0.5 font-mono text-sm font-semibold text-foreground">
                  {fmt(nextExpected.expectedPrincipalMinor)}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xs tracking-wider text-foreground-muted uppercase">
                  Expected interest
                </p>
                <p className="tnum mt-0.5 font-mono text-sm font-semibold text-foreground">
                  {nextExpected.expectedInterestMinor !== null
                    ? fmt(nextExpected.expectedInterestMinor)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xs tracking-wider text-foreground-muted uppercase">
                  Expected total
                </p>
                <p className="tnum mt-0.5 font-mono text-sm font-bold text-accent">
                  {fmt(nextExpected.expectedTotalMinor)}
                </p>
              </div>
            </div>
          </div>
        </BorderGlow>
      ) : null}

      {/* Principal vs Interest Breakdown Chart across Observed Installments */}
      {chartData.length > 0 ? (
        <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={420} className="p-5">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
              Amortization Mix
            </p>
            <h2 className="mt-0.5 text-base font-bold text-foreground">
              Billed principal vs interest per installment
            </h2>
          </div>
          <div className="mt-4 h-[190px] w-full">
            {privacyMode ? (
              <div className="grid h-full place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30">
                <p className="font-mono text-xs text-foreground-muted">
                  Chart hidden while privacy mode is enabled
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                    axisLine={{ stroke: "var(--color-axis)" }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(value: number) => formatChartAxisMinor(value, privacyMode)}
                    tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--color-surface-muted)", opacity: 0.35 }}
                    content={<ChartTooltip formatValue={(value) => fmtCompact(value)} />}
                  />
                  <Bar
                    dataKey="principalMinor"
                    name="Principal"
                    stackId="inst"
                    fill="var(--color-chart-1)"
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="interestMinor"
                    name="Interest"
                    stackId="inst"
                    fill="var(--color-expense)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </SpotlightCard>
      ) : null}

      {/* Posted Installment History */}
      <div className="space-y-3">
        <div>
          <h2 id="emi-installments-heading" className="text-base font-bold text-foreground">
            Posted installment history
          </h2>
          <p className="text-xs text-foreground-muted">
            Billed installments linked to their principal and interest ledger entries.
          </p>
        </div>

        {installments.length === 0 ? (
          <div className="rounded-3xl border border-line bg-panel p-6 text-center backdrop-blur-md">
            <p className="text-sm font-semibold text-foreground">
              No billed installments linked yet
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              Import your credit card statement transactions first, then link each billed principal
              and interest row here.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="emi-installments-heading"
            className="overflow-x-auto rounded-3xl border border-line bg-panel backdrop-blur-md"
          >
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-surface-muted/80 font-mono text-2xs tracking-wider text-foreground-muted uppercase backdrop-blur-xs">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    #
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Billed date
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Principal entry
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Interest entry
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Total
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {installments.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/35">
                    <th scope="row" className="px-4 py-3 font-mono font-semibold text-foreground">
                      #{item.installmentNumber}
                    </th>
                    <td className="px-4 py-3 text-xs text-foreground-muted">
                      {formatDate(item.billedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="tnum font-mono font-semibold text-foreground">
                        {fmt(item.principalMinor)}
                      </p>
                      <p className="max-w-[220px] truncate text-2xs text-foreground-muted">
                        {item.principalTransaction !== null &&
                        item.principalTransaction !== undefined
                          ? item.principalTransaction.description
                          : item.principalTransactionId !== null
                            ? "Linked transaction"
                            : "Unlinked"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="tnum font-mono font-medium text-foreground">
                        {fmt(item.interestMinor)}
                      </p>
                      <p className="max-w-[220px] truncate text-2xs text-foreground-muted">
                        {item.interestTransaction !== null && item.interestTransaction !== undefined
                          ? item.interestTransaction.description
                          : item.interestMinor === 0
                            ? "No interest"
                            : "Unlinked"}
                      </p>
                    </td>
                    <td className="tnum px-4 py-3 text-right font-mono font-bold text-foreground">
                      {fmt(item.totalMinor)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deleteInstallment.isPending}
                        onClick={() =>
                          void handleUnlinkInstallment(item.id, item.installmentNumber)
                        }
                      >
                        Unlink
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {plan.notes !== null ? (
        <div className="rounded-2xl border border-line bg-surface-muted/35 p-3.5 text-xs text-foreground-muted">
          <span className="font-semibold text-foreground">Notes:</span> {plan.notes}
        </div>
      ) : null}

      <EditEmiPlanSheet plan={plan} open={editOpen} onClose={() => setEditOpen(false)} />
      <RecordEmiInstallmentSheet
        plan={plan}
        defaultInstallmentNumber={defaultNextNumber}
        open={installmentOpen}
        onClose={() => setInstallmentOpen(false)}
      />
    </section>
  );
}
