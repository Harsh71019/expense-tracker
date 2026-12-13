"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type AssetKind,
  type InvestmentPulse
} from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";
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

import { ChartCard, ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const KIND_LABELS: Readonly<Record<AssetKind, string>> = {
  investment: "Investments",
  fixed_deposit: "Fixed Deposits",
  gold: "Gold",
  silver: "Silver",
  loan_receivable: "Receivable",
  loan_liability: "Liability"
};

const KIND_COLORS = [
  "var(--color-chart-4)",
  "var(--color-chart-2)",
  "var(--color-chart-1)",
  "var(--color-chart-5)"
] as const;

function formatMonthLabel(month: string): string {
  const [y, m] = month.split("-");
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
  return new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(date);
}

type InvestmentPulsePanelProps = Readonly<{
  pulse: InvestmentPulse;
}>;

export function InvestmentPulsePanel({ pulse }: InvestmentPulsePanelProps): ReactNode {
  const { privacyMode } = usePrivacy();

  const fmt = (minor: number): string =>
    privacyMode ? "₹ ••••••" : formatSignedCompactMinor(minor);

  const chartData = pulse.monthly.map((entry) => ({
    month: formatMonthLabel(entry.month),
    rawMonth: entry.month,
    investedMinor: entry.investedMinor
  }));
  const hasAnyInvested = chartData.some((entry) => entry.investedMinor > 0);

  const returnLabel =
    pulse.totalReturnPct !== null
      ? `${pulse.totalReturnPct >= 0 ? "+" : ""}${pulse.totalReturnPct.toFixed(1)}%`
      : null;

  return (
    <ChartCard
      eyebrow="Wealth & SIPs"
      title="Investments pulse"
      subtitle={
        <>
          Portfolio:{" "}
          <strong className="tnum font-semibold text-foreground">
            {fmt(pulse.totalPortfolioMinor)}
          </strong>
          {returnLabel !== null ? (
            <span
              className={`ml-1.5 font-mono text-xs font-semibold ${
                (pulse.totalReturnPct ?? 0) >= 0 ? "text-income" : "text-expense"
              }`}
            >
              ({returnLabel})
            </span>
          ) : null}
          {" · "}This month:{" "}
          <strong className="tnum font-semibold text-foreground">
            {fmt(pulse.investedThisMonthMinor)}
          </strong>
        </>
      }
      controls={
        <Link
          href="/assets"
          className="rounded-full border border-line bg-surface-muted/60 px-3 py-1 text-2xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
        >
          Portfolio →
        </Link>
      }
      spotlightColor="var(--color-chart-4)"
      className="h-full"
    >
      <div className="flex flex-1 flex-col gap-4">
        <div className="relative min-h-[240px] w-full flex-1">
          <div className="absolute inset-0">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minHeight={240}
              initialDimension={{ width: 520, height: 240 }}
            >
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="var(--color-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  width={64}
                  domain={hasAnyInvested ? [0, "auto"] : [0, 100000]}
                  tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                  tickFormatter={(v: number) => formatChartAxisMinor(v, privacyMode)}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--color-grid)" }}
                  content={<ChartTooltip formatValue={formatMinor} />}
                />
                <Bar
                  dataKey="investedMinor"
                  name="Invested"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={34}
                  isAnimationActive={false}
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.rawMonth}
                      fill={
                        entry.rawMonth === pulse.period
                          ? "var(--color-chart-4)"
                          : "color-mix(in srgb, var(--color-chart-4) 45%, transparent)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Asset Kind Allocation Strip */}
        {pulse.allocation.length > 0 ? (
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              {pulse.allocation.map((item, idx) => (
                <div
                  key={item.kind}
                  style={{
                    width: `${Math.max(2, item.pct)}%`,
                    backgroundColor: KIND_COLORS[idx % KIND_COLORS.length] ?? "var(--color-chart-4)"
                  }}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-muted">
              {pulse.allocation.map((item, idx) => (
                <span key={item.kind} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor:
                        KIND_COLORS[idx % KIND_COLORS.length] ?? "var(--color-chart-4)"
                    }}
                    aria-hidden="true"
                  />
                  {KIND_LABELS[item.kind]}:{" "}
                  <strong className="tnum font-mono text-foreground">{fmt(item.valueMinor)}</strong>{" "}
                  ({Math.round(item.pct)}%)
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </ChartCard>
  );
}
