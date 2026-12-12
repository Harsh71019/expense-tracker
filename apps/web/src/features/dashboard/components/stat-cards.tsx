import type { DashboardStats } from "@treasury-ops/shared";
import { formatSignedCompactMinor } from "@treasury-ops/shared";
import type { ReactNode } from "react";

import { CountUp } from "@/components/bits";
import { StatCard, StatCardLabel, StatCardValue } from "@/components/ui/stat-card";
import { Sparkline } from "@/features/assets";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type Stat = Readonly<{
  label: string;
  numericValue: number | null;
  format: (value: number) => string;
  fallback: string;
  deltaPct: number | null;
  goodWhenUp: boolean;
  trend: readonly number[];
  isMonetary: boolean;
  spotlightColor: string;
}>;

function deltaLabel(deltaPct: number | null): string {
  if (deltaPct === null) return "—";
  const rounded = Math.round(Math.abs(deltaPct));
  const arrow = deltaPct > 0 ? "↑" : deltaPct < 0 ? "↓" : "→";
  return `${arrow} ${rounded}% MoM`;
}

function isGood(deltaPct: number | null, goodWhenUp: boolean): boolean {
  if (deltaPct === null || deltaPct === 0) return true;
  return goodWhenUp ? deltaPct > 0 : deltaPct < 0;
}

export function StatCards({ stats }: Readonly<{ stats: DashboardStats }>): ReactNode {
  const { privacyMode } = usePrivacy();

  const items: readonly Stat[] = [
    {
      label: `SPENT · ${stats.period}`,
      numericValue: stats.spent.valueMinor,
      format: (v) => formatSignedCompactMinor(Math.round(v)),
      fallback: "—",
      deltaPct: stats.spent.deltaPct,
      goodWhenUp: false,
      trend: stats.spent.trend,
      isMonetary: true,
      spotlightColor: "var(--color-expense)"
    },
    {
      label: `INCOME · ${stats.period}`,
      numericValue: stats.income.valueMinor,
      format: (v) => formatSignedCompactMinor(Math.round(v)),
      fallback: "—",
      deltaPct: stats.income.deltaPct,
      goodWhenUp: true,
      trend: stats.income.trend,
      isMonetary: true,
      spotlightColor: "var(--color-income)"
    },
    {
      label: "SAVINGS RATE",
      numericValue: stats.savingsRate.valuePct,
      format: (v) => `${Math.round(v)}%`,
      fallback: "Not available",
      deltaPct: stats.savingsRate.deltaPct,
      goodWhenUp: true,
      trend: stats.savingsRate.trend.filter((value): value is number => value !== null),
      isMonetary: false,
      spotlightColor: "var(--color-chart-4)"
    },
    {
      label: "NET WORTH",
      numericValue: stats.netWorth.valueMinor,
      format: (v) => formatSignedCompactMinor(Math.round(v)),
      fallback: "—",
      deltaPct: stats.netWorth.deltaPct,
      goodWhenUp: true,
      trend: stats.netWorth.trend,
      isMonetary: true,
      spotlightColor: "var(--color-chart-1)"
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map((stat) => {
        const good = isGood(stat.deltaPct, stat.goodWhenUp);
        const color = good ? "var(--color-income)" : "var(--color-expense)";

        return (
          <StatCard
            key={stat.label}
            as="div"
            spotlightColor={stat.spotlightColor}
            className="group"
          >
            <StatCardLabel className="transition-colors group-hover:text-foreground">
              {stat.label}
            </StatCardLabel>
            <StatCardValue>
              {privacyMode && stat.isMonetary ? (
                "₹ ••••••"
              ) : stat.numericValue === null ? (
                stat.fallback
              ) : (
                <CountUp value={stat.numericValue} format={stat.format} />
              )}
            </StatCardValue>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                  good
                    ? "border border-income/25 bg-income/10 text-income"
                    : "border border-expense/25 bg-expense/10 text-expense"
                }`}
              >
                {deltaLabel(stat.deltaPct)}
              </span>
              {stat.trend.length > 1 ? (
                <Sparkline values={stat.trend} color={color} width={70} height={30} />
              ) : null}
            </div>
          </StatCard>
        );
      })}
    </div>
  );
}
