"use client";

import {
  formatSignedCompactMinor,
  type EmiAccountSummary,
  type EmiMonthlySchedulePoint
} from "@treasury-ops/shared";
import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { RubberSegment, SpotlightCard } from "@/components/bits";
import { ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const CHART_MODES = [
  { value: "runoff", label: "12M Runoff" },
  { value: "cards", label: "By Card" }
] as const;

type ChartMode = (typeof CHART_MODES)[number]["value"];

type EmiAnalyticsPanelProps = Readonly<{
  monthlySchedule: readonly EmiMonthlySchedulePoint[];
  byAccount: readonly EmiAccountSummary[];
}>;

export function EmiAnalyticsPanel({
  monthlySchedule,
  byAccount
}: EmiAnalyticsPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<ChartMode>("runoff");

  const hasRunoff = monthlySchedule.some((point) => point.totalMinor > 0);
  const hasCards = byAccount.length > 0;
  if (!hasRunoff && !hasCards) return null;

  const cardData = byAccount.slice(0, 8).map((card) => ({
    name: card.accountName.length > 14 ? `${card.accountName.slice(0, 13)}…` : card.accountName,
    emiRemainingMinor: card.remainingPrincipalMinor,
    cardDebtMinor: Math.max(0, -card.cardBalanceMinor)
  }));

  return (
    <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={480} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            {mode === "runoff" ? "12-Month Payoff Projection" : "Card Liability Concentration"}
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {mode === "runoff"
              ? "Scheduled EMI principal & interest runoff"
              : "Remaining EMI principal vs card balance"}
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            {mode === "runoff"
              ? "Projected monthly installments across active EMI plans over the next 12 months."
              : "How much of each credit card's ledger balance is backed by remaining EMI principal."}
          </p>
        </div>

        <RubberSegment
          options={CHART_MODES}
          value={mode}
          onChange={setMode}
          ariaLabel="EMI analytics view"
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
        ) : mode === "runoff" ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={[...monthlySchedule]}
              margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-grid)" vertical={false} />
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
                width={56}
              />
              <Tooltip
                cursor={{ fill: "var(--color-surface-muted)", opacity: 0.35 }}
                content={<ChartTooltip formatValue={(value) => formatSignedCompactMinor(value)} />}
              />
              <Bar
                dataKey="principalMinor"
                name="Principal"
                stackId="emi"
                fill="var(--color-chart-1)"
                radius={[0, 0, 0, 0]}
                maxBarSize={36}
              />
              <Bar
                dataKey="interestMinor"
                name="Interest"
                stackId="emi"
                fill="var(--color-expense)"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cardData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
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
                dataKey="emiRemainingMinor"
                name="EMI Remaining"
                fill="var(--color-chart-1)"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
              <Bar
                dataKey="cardDebtMinor"
                name="Card Balance"
                fill="var(--color-chart-3)"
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
