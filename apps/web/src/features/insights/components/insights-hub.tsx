"use client";

import { formatMinor, formatSignedCompactMinor, type InsightsOverview } from "@treasury-ops/shared";
import { ArrowRight, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import {
  AnimatedList,
  AnimatedListItem,
  BorderGlow,
  CountUp,
  SpotlightCard
} from "@/components/bits";
import { ChartCard, ChartTooltip } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { useInsightsOverview } from "../hooks/use-insights-overview";

type InsightsHubProps = Readonly<{
  initialOverview: InsightsOverview | null;
  email: string;
}>;

function formatYAxisTick(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  if (value === 0) return "₹0";
  return formatSignedCompactMinor(Math.round(value));
}

export function InsightsHub({ initialOverview, email }: InsightsHubProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const query = useInsightsOverview(initialOverview);
  const overview = query.data ?? initialOverview;

  if (overview == null) {
    return (
      <EmptyState
        title="Insights are unavailable"
        description="Behavioral burn metrics could not be loaded right now."
      />
    );
  }

  const { summary } = overview;
  const momPositive = summary.momDeltaMinor <= 0;

  return (
    <section className="space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Intelligence digest · {overview.month}
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Insights &amp; behavior
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/reports"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/50 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:text-accent"
            >
              Monthly Reports
            </Link>
            <Link
              href="/cash-flow"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/50 px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/50 hover:text-accent"
            >
              Cash-Flow Forecast
            </Link>
            <span className="hidden truncate font-mono text-2xs text-foreground-muted sm:inline">
              {email}
            </span>
          </div>
        </div>
      </BorderGlow>

      <section aria-label="Insights metrics" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            MTD Ordinary Burn
          </p>
          <p className="tnum mt-2 font-mono text-2xl font-bold text-foreground">
            {privacyMode ? (
              "₹ ••••••"
            ) : (
              <CountUp
                value={summary.currentSpendMinor / 100}
                format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
              />
            )}
          </p>
          <p className="tnum mt-1.5 text-xs text-foreground-muted">
            Prior full month:{" "}
            {privacyMode ? "••••" : formatSignedCompactMinor(summary.prevSpendMinor)}
          </p>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor={momPositive ? "var(--color-income)" : "var(--color-warning)"}
          className="p-5"
        >
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            MoM Burn Delta
          </p>
          <p
            className={`tnum mt-2 font-mono text-2xl font-bold ${
              momPositive ? "text-income" : "text-warning"
            }`}
          >
            {privacyMode ? (
              "₹ ••••••"
            ) : (
              <CountUp
                value={summary.momDeltaMinor / 100}
                format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
              />
            )}
          </p>
          <p className="tnum mt-1.5 text-xs text-foreground-muted">
            {summary.momDeltaPct !== null
              ? `${summary.momDeltaPct >= 0 ? "+" : ""}${summary.momDeltaPct.toFixed(1)}% vs ${overview.prevMonth}`
              : "No prior month baseline"}
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-accent)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Weekend Daily Avg
          </p>
          <p className="tnum mt-2 font-mono text-2xl font-bold text-foreground">
            {privacyMode ? (
              "₹ ••••••"
            ) : (
              <CountUp
                value={summary.weekendDailyAvgMinor / 100}
                format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
              />
            )}
          </p>
          <p className="tnum mt-1.5 text-xs text-foreground-muted">
            Weekday avg: {privacyMode ? "••••" : formatMinor(summary.weekdayDailyAvgMinor)}/day
          </p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Recurring Commitments
          </p>
          <p className="tnum mt-2 font-mono text-2xl font-bold text-foreground">
            {privacyMode ? (
              "₹ ••••••"
            ) : (
              <CountUp
                value={summary.activeRecurringMonthlyMinor / 100}
                format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
              />
            )}
          </p>
          <p className="mt-1.5 text-xs text-foreground-muted">
            {summary.activeSubscriptionCount} active recurring rules/mo
          </p>
        </SpotlightCard>
      </section>

      {overview.callouts.length > 0 ? (
        <AnimatedList className="grid gap-3.5 md:grid-cols-3">
          {overview.callouts.map((callout, index) => (
            <AnimatedListItem key={callout.id} index={index}>
              <Link href={callout.href} className="block h-full">
                <SpotlightCard
                  spotlightColor={
                    callout.tone === "positive"
                      ? "var(--color-income)"
                      : callout.tone === "warning"
                        ? "var(--color-warning)"
                        : "var(--color-accent)"
                  }
                  className="flex h-full flex-col justify-between p-5 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant={
                          callout.tone === "positive"
                            ? "success"
                            : callout.tone === "warning"
                              ? "pending"
                              : "accent"
                        }
                      >
                        <Sparkles className="mr-1 h-3 w-3" /> Signal
                      </Badge>
                      <ArrowRight className="h-4 w-4 text-foreground-muted" />
                    </div>
                    <h2 className="mt-3 text-sm font-bold text-foreground">{callout.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                      {callout.detail}
                    </p>
                  </div>
                </SpotlightCard>
              </Link>
            </AnimatedListItem>
          ))}
        </AnimatedList>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <ChartCard
            eyebrow="Cadence habits"
            title="Weekday vs weekend burn"
            subtitle={`Average daily spend in ${overview.month}`}
            spotlightColor="var(--color-accent)"
          >
            <div
              role="img"
              aria-label="Weekday versus weekend daily spending average"
              className="h-[230px] w-full min-w-0"
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 320, height: 230 }}
              >
                <BarChart
                  data={[...overview.weekdayVsWeekend]}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 5"
                    vertical={false}
                    stroke="var(--color-grid)"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tickMargin={8}
                    tick={{
                      fill: "var(--color-foreground-muted)",
                      fontSize: 11,
                      fontFamily: "var(--font-mono)"
                    }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={56}
                    tickFormatter={(v: number) => formatYAxisTick(v, privacyMode)}
                    tick={{
                      fill: "var(--color-foreground-muted)",
                      fontSize: 11,
                      fontFamily: "var(--font-mono)"
                    }}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar
                    dataKey="avgDailyMinor"
                    name="Daily Avg"
                    fill="var(--color-accent)"
                    radius={[8, 8, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>

        <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-6 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[1.2px] text-foreground-muted uppercase">
                Merchant creep (30d vs prior 30d)
              </p>
              <h2 className="mt-1 text-base font-bold text-foreground">Top merchants by spend</h2>
            </div>
            <Badge variant="info">{overview.topMerchants.length} tracked</Badge>
          </div>

          {overview.topMerchants.length === 0 ? (
            <p className="py-10 text-center text-sm text-foreground-muted">
              Not enough recent expenses to track merchant shifts.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {overview.topMerchants.map((merchant) => {
                const increased = merchant.deltaMinor > 0;
                return (
                  <li
                    key={merchant.description}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/40 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {merchant.description}
                      </p>
                      <p className="tnum mt-0.5 font-mono text-2xs text-foreground-muted">
                        {merchant.txnCount} txn{merchant.txnCount === 1 ? "" : "s"} · prior 30d{" "}
                        {privacyMode ? "••••" : formatMinor(merchant.prevMinor)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="tnum font-mono text-sm font-bold text-foreground">
                        {privacyMode ? "••••" : formatMinor(merchant.currentMinor)}
                      </p>
                      <p
                        className={`tnum inline-flex items-center gap-1 font-mono text-2xs font-semibold ${
                          increased ? "text-expense" : "text-income"
                        }`}
                      >
                        {increased ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : (
                          <TrendingDown className="h-3 w-3" />
                        )}
                        {privacyMode ? "••••" : formatSignedCompactMinor(merchant.deltaMinor)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SpotlightCard>
      </div>
    </section>
  );
}
