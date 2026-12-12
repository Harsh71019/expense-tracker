"use client";

import { formatMinor, type CashflowResponse, type DashboardRange } from "@treasury-ops/shared";
import { useState } from "react";
import type { ReactNode } from "react";

import { ChartCard } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { useCashflow } from "../hooks/use-cashflow";
import { CashFlowChart } from "./cash-flow-chart";
import { RangeTabs } from "./range-tabs";

type CashFlowPanelProps = Readonly<{
  initialCashflow: CashflowResponse;
  initialRange: DashboardRange;
}>;

export function CashFlowPanel({ initialCashflow, initialRange }: CashFlowPanelProps): ReactNode {
  const [range, setRange] = useState<DashboardRange>(initialRange);
  const { privacyMode } = usePrivacy();
  const query = useCashflow(range, range === initialRange ? initialCashflow : undefined);
  const cashflow = query.data ?? initialCashflow;

  const tableView =
    cashflow.buckets.length === 0 ? (
      <p className="py-10 text-center text-sm text-foreground-muted">No cash flow data yet.</p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
              <th className="py-2 pr-4 font-semibold">Period</th>
              <th className="py-2 px-3 text-right font-semibold">Income</th>
              <th className="py-2 px-3 text-right font-semibold">Spending</th>
              <th className="py-2 pl-3 text-right font-semibold">Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {cashflow.buckets.map((bucket) => {
              const net = bucket.incomeMinor - bucket.expenseMinor;
              return (
                <tr key={bucket.label} className="transition-colors hover:bg-surface-muted/40">
                  <td className="py-2.5 pr-4 font-mono font-medium text-foreground">
                    {bucket.label}
                  </td>
                  <td className="tnum py-2.5 px-3 text-right font-mono text-income">
                    {privacyMode ? "₹ ••••••" : formatMinor(bucket.incomeMinor)}
                  </td>
                  <td className="tnum py-2.5 px-3 text-right font-mono text-expense">
                    {privacyMode ? "₹ ••••••" : formatMinor(bucket.expenseMinor)}
                  </td>
                  <td
                    className={`tnum py-2.5 pl-3 text-right font-mono font-semibold ${
                      net >= 0 ? "text-income" : "text-expense"
                    }`}
                  >
                    {privacyMode
                      ? "₹ ••••••"
                      : `${net >= 0 ? "+" : "-"}${formatMinor(Math.abs(net))}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );

  return (
    <ChartCard
      title="Cash flow"
      subtitle="Income vs. spending over time"
      spotlightColor="var(--color-income)"
      controls={<RangeTabs value={range} onChange={setRange} label="Cash flow range" />}
      legend={
        <>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-2 rounded-full bg-income" aria-hidden="true" />
            Income
          </span>
          <span className="flex items-center gap-1.5 text-xs text-foreground-muted">
            <span className="h-2 w-2 rounded-full bg-expense" aria-hidden="true" />
            Spending
          </span>
        </>
      }
      table={tableView}
    >
      <CashFlowChart buckets={cashflow.buckets} />
    </ChartCard>
  );
}
