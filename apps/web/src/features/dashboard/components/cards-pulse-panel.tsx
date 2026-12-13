"use client";

import {
  formatMinor,
  formatSignedCompactMinor,
  type CardOverviewItem,
  type CardsOverview
} from "@treasury-ops/shared";
import { CreditCard } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { GlareHover, RubberSegment, SpotlightCard } from "@/components/bits";
import { ChartTooltip, formatChartAxisMinor } from "@/components/charts";
import { usePrivacy } from "@/lib/privacy/privacy-context";

const CARD_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-4)",
  "var(--color-chart-3)",
  "var(--color-chart-6)",
  "var(--color-chart-7)",
  "var(--color-chart-5)",
  "var(--color-chart-2)"
] as const;

const CHART_MODES = [
  { value: "month", label: "This Month" },
  { value: "trend", label: "6M Trend" }
] as const;

type ChartMode = (typeof CHART_MODES)[number]["value"];

function formatShortDue(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

function formatMonthLabel(month: string): string {
  const [y, m] = month.split("-");
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
  return new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(date);
}

type CardsPulsePanelProps = Readonly<{
  overview: CardsOverview;
}>;

export function CardsPulsePanel({ overview }: CardsPulsePanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [mode, setMode] = useState<ChartMode>("month");

  const fmt = (minor: number): string =>
    privacyMode ? "₹ ••••••" : formatSignedCompactMinor(minor);

  if (overview.cards.length === 0) {
    return (
      <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
              All Cards
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
              Credit cards pulse
            </h2>
            <p className="mt-1 text-sm text-foreground-muted">
              No active credit cards yet. Add a credit card account to track card-wise graphs and
              upcoming bills here.
            </p>
          </div>
          <Link
            href="/accounts"
            className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent"
          >
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            Manage accounts
          </Link>
        </div>
      </SpotlightCard>
    );
  }

  const monthBarData = overview.cards.map((card, index) => ({
    name: card.name,
    spentMinor: card.spentThisMonthMinor,
    color: CARD_COLORS[index % CARD_COLORS.length] ?? "var(--color-chart-1)"
  }));

  const trendData = overview.trendMonths.map((month) => {
    const row: Record<string, string | number> = { month: formatMonthLabel(month) };
    for (const card of overview.cards) {
      const entry = card.monthlyTrend.find((item) => item.month === month);
      row[card.accountId] = entry?.amountMinor ?? 0;
    }
    return row;
  });

  return (
    <SpotlightCard spotlightColor="var(--color-chart-1)" spotlightSize={500} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            All Cards · {overview.cards.length} {overview.cards.length === 1 ? "Card" : "Cards"}
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            Card-wise spending &amp; bills
          </h2>
          <p className="mt-0.5 text-sm text-foreground-muted">
            Total card spend:{" "}
            <strong className="tnum font-semibold text-foreground">
              {fmt(overview.totalCardSpendMinor)}
            </strong>
            {overview.totalUnpaidBillsMinor > 0 ? (
              <>
                {" "}
                · Unpaid bills:{" "}
                <strong className="tnum font-semibold text-warning">
                  {fmt(overview.totalUnpaidBillsMinor)}
                </strong>
              </>
            ) : (
              " · All bills settled"
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <RubberSegment
            options={CHART_MODES}
            value={mode}
            onChange={setMode}
            ariaLabel="Card chart view"
            size="sm"
          />
          <Link
            href="/bills"
            className="hidden rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground sm:inline-flex"
          >
            Bills →
          </Link>
        </div>
      </div>

      {/* Main Layout: Card Tiles + Multi-Card Graph */}
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        {/* Left: All Credit Card Tiles */}
        <div className="grid gap-3 sm:grid-cols-2">
          {overview.cards.map((card, index) => {
            const spanFull = overview.cards.length % 2 === 1 && index === overview.cards.length - 1;
            return (
              <div key={card.accountId} className={spanFull ? "sm:col-span-2" : ""}>
                <CreditCardTile
                  card={card}
                  accent={CARD_COLORS[index % CARD_COLORS.length] ?? "var(--color-chart-1)"}
                  privacyMode={privacyMode}
                />
              </div>
            );
          })}
        </div>

        {/* Right: All Cards Comparison / 6M Trend Chart */}
        <div className="flex flex-col rounded-2xl border border-line bg-surface-muted/30 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-2xs font-semibold tracking-[0.12em] text-foreground-muted uppercase">
              {mode === "month" ? "Spend by card this month" : "6-month spend across all cards"}
            </span>
          </div>

          <div className="relative min-h-[260px] w-full flex-1">
            <div className="absolute inset-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minHeight={260}
                initialDimension={{ width: 520, height: 260 }}
              >
                {mode === "month" ? (
                  <BarChart
                    data={monthBarData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      stroke="var(--color-grid)"
                      strokeDasharray="3 3"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                      tickFormatter={(v: number) => formatChartAxisMinor(v, privacyMode)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={128}
                      tick={{ fill: "var(--color-foreground)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--color-grid)" }}
                      content={<ChartTooltip formatValue={formatMinor} />}
                    />
                    <Bar dataKey="spentMinor" name="Spent" radius={[0, 8, 8, 0]} maxBarSize={26}>
                      {monthBarData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                ) : (
                  <BarChart data={trendData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid
                      stroke="var(--color-grid)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={64}
                      tick={{ fill: "var(--color-foreground-muted)", fontSize: 11 }}
                      tickFormatter={(v: number) => formatChartAxisMinor(v, privacyMode)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--color-grid)" }}
                      content={<ChartTooltip formatValue={formatMinor} />}
                    />
                    {overview.cards.map((card, index) => (
                      <Bar
                        key={card.accountId}
                        dataKey={card.accountId}
                        name={card.name}
                        stackId="cards"
                        fill={CARD_COLORS[index % CARD_COLORS.length] ?? "var(--color-chart-1)"}
                        radius={index === overview.cards.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                        maxBarSize={32}
                      />
                    ))}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

function CreditCardTile({
  card,
  accent,
  privacyMode
}: Readonly<{
  card: CardOverviewItem;
  accent: string;
  privacyMode: boolean;
}>): ReactNode {
  const sparkData = card.dailySeries.map((pt, idx) => ({
    day: idx + 1,
    amountMinor: pt.amountMinor
  }));
  const bill = card.latestBill;
  const hasUnpaidBill = bill !== null && bill.paymentStatus !== "paid" && bill.remainingMinor > 0;

  return (
    <GlareHover className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <Link
              href={`/accounts/${card.accountId}`}
              className="truncate text-sm font-semibold text-foreground hover:text-accent"
            >
              {card.name}
            </Link>
          </div>
          <p className="mt-1 tnum font-mono text-xl font-bold text-foreground">
            {privacyMode ? "₹ ••••••" : formatSignedCompactMinor(card.spentThisMonthMinor)}
          </p>
        </div>

        <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 font-mono text-2xs text-foreground-muted">
          {card.txnCount} {card.txnCount === 1 ? "txn" : "txns"}
        </span>
      </div>

      {/* Mini daily spend sparkline */}
      <div className="mt-2 h-11 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sparkData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`spark-${card.accountId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity={0.35} />
                <stop offset="100%" stopColor={accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="amountMinor"
              stroke={accent}
              strokeWidth={1.75}
              fill={`url(#spark-${card.accountId})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Bill status footer */}
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2 text-2xs">
        {hasUnpaidBill ? (
          <>
            <span className="font-mono font-semibold text-warning">
              Due {formatShortDue(bill.dueDate)}
            </span>
            <span className="tnum font-mono font-semibold text-foreground">
              {privacyMode ? "₹ ••••" : formatSignedCompactMinor(bill.remainingMinor)} due
            </span>
          </>
        ) : bill !== null ? (
          <>
            <span className="font-mono text-income">Bill paid</span>
            <span className="tnum font-mono text-foreground-muted">
              {card.dueDay !== null ? `Due day ${card.dueDay}` : "Settled"}
            </span>
          </>
        ) : (
          <>
            <span className="font-mono text-foreground-muted">No bill generated</span>
            <span className="tnum font-mono text-foreground-muted">
              {card.deltaPct !== null
                ? `${card.deltaPct > 0 ? "+" : ""}${Math.round(card.deltaPct)}% MoM`
                : "Active"}
            </span>
          </>
        )}
      </div>
    </GlareHover>
  );
}
