"use client";

import {
  formatSignedCompactMinor,
  type AccountOverviewItem,
  type AccountsOverviewRange
} from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { RubberSegment, SpotlightCard } from "@/components/bits";
import { ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { getAccountTypeMeta } from "./account-type-meta";

const CHART_MODES = [
  { value: "balances", label: "Balances" },
  { value: "cashflow", label: "In vs Out" }
] as const;

type ChartMode = (typeof CHART_MODES)[number]["value"];

type AccountsAnalyticsPanelProps = Readonly<{
  accounts: readonly AccountOverviewItem[];
  range: AccountsOverviewRange;
}>;

export function AccountsAnalyticsPanel({
  accounts,
  range
}: AccountsAnalyticsPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<ChartMode>("balances");

  const activeAccounts = accounts.filter((account) => !account.isArchived);
  if (activeAccounts.length === 0) return null;

  const balanceData = [...activeAccounts]
    .sort((a, b) => Math.abs(b.balanceMinor) - Math.abs(a.balanceMinor))
    .slice(0, 8)
    .map((account) => ({
      name: account.name.length > 14 ? `${account.name.slice(0, 13)}…` : account.name,
      fullName: account.name,
      balanceMinor: account.balanceMinor,
      color:
        account.balanceMinor < 0 ? "var(--color-expense)" : getAccountTypeMeta(account.type).color
    }));

  const cashflowData = [...activeAccounts]
    .sort(
      (a, b) =>
        b.periodInflowMinor + b.periodOutflowMinor - (a.periodInflowMinor + a.periodOutflowMinor)
    )
    .slice(0, 8)
    .map((account) => ({
      name: account.name.length > 14 ? `${account.name.slice(0, 13)}…` : account.name,
      fullName: account.name,
      inflowMinor: account.periodInflowMinor,
      outflowMinor: account.periodOutflowMinor
    }));

  const rangeLabel =
    range === "30d" ? "Last 30 days" : range === "90d" ? "Last 90 days" : "Last 12 months";

  return (
    <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={480} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            Account Comparison · {rangeLabel}
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {mode === "balances"
              ? "Balance distribution across accounts"
              : "Inflow vs outflow by account"}
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            {mode === "balances"
              ? "Top active accounts ranked by magnitude (liabilities shown negative)."
              : "Compare where money enters and leaves across your most active accounts."}
          </p>
        </div>

        <RubberSegment
          options={CHART_MODES}
          value={mode}
          onChange={setMode}
          ariaLabel="Accounts analytics chart view"
          size="sm"
        />
      </div>

      <div className="mt-5 h-[220px] w-full">
        {privacyMode ? (
          <div className="grid h-full place-items-center rounded-2xl border border-dashed border-line bg-surface-muted/30">
            <p className="font-mono text-xs text-foreground-muted">
              Chart hidden while privacy mode is enabled
            </p>
          </div>
        ) : mode === "balances" ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={balanceData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-grid)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={{ stroke: "var(--color-axis)" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(value: number) => formatChartAxisMinor(value, privacyMode)}
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ fill: "var(--color-surface-muted)", opacity: 0.35 }}
                content={<ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />}
              />
              <Bar dataKey="balanceMinor" name="Balance" radius={[6, 6, 0, 0]} maxBarSize={44}>
                {balanceData.map((entry) => (
                  <Cell key={entry.fullName} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cashflowData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-grid)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={{ stroke: "var(--color-axis)" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(value: number) => formatChartAxisMinor(value, privacyMode)}
                tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ fill: "var(--color-surface-muted)", opacity: 0.35 }}
                content={<ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />}
              />
              <Bar
                dataKey="inflowMinor"
                name="Inflow"
                fill="var(--color-income)"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
              <Bar
                dataKey="outflowMinor"
                name="Outflow"
                fill="var(--color-expense)"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </SpotlightCard>
  );
}
