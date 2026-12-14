"use client";

import {
  formatSignedCompactMinor,
  type CashflowForecastHistoryPoint,
  type CashflowForecastOverviewSummary,
  type CashflowForecastSnapshot
} from "@treasury-ops/shared";
import { Info } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { SpotlightCard } from "@/components/bits";
import { Money } from "@/components/ui/money";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { formatTimestamp } from "../model/cashflow-view";

type CashflowEvidencePanelProps = Readonly<{
  forecast: CashflowForecastSnapshot;
  summary: CashflowForecastOverviewSummary;
  history: readonly CashflowForecastHistoryPoint[];
  rangeEligible: boolean;
}>;

const dateLabel = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata"
});

function coverageLabel(coverageBps: number | null): string {
  if (coverageBps === null) return "Not measured";
  return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(coverageBps / 100)}%`;
}

function Fact({ label, children }: Readonly<{ label: string; children: ReactNode }>): ReactNode {
  return (
    <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
      <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
        {label}
      </dt>
      <dd className="tnum mt-1.5 text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

function Notice({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-2xl border border-warning/35 bg-warning/10 p-3 text-xs leading-relaxed text-foreground"
    >
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export function CashflowEvidencePanel({
  forecast,
  summary,
  history,
  rangeEligible
}: CashflowEvidencePanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const trend = useMemo(
    () =>
      history.map((point) => ({
        label: dateLabel.format(point.asOf),
        pointMinor: point.pointBalanceMinor
      })),
    [history]
  );
  const degraded = forecast.resources.outcome.status === "degraded";
  const insufficient = forecast.sufficiency.status === "insufficient";
  const firstTrend = trend[0];
  const lastTrend = trend.at(-1);
  const trendDelta =
    firstTrend !== undefined && lastTrend !== undefined && trend.length > 1
      ? lastTrend.pointMinor - firstTrend.pointMinor
      : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <SpotlightCard
        as="section"
        aria-labelledby="forecast-evidence"
        spotlightColor="var(--color-chart-4)"
        spotlightSize={440}
        className="space-y-4 p-5 sm:p-6"
      >
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
            Model telemetry
          </p>
          <h2
            id="forecast-evidence"
            className="mt-1.5 text-lg font-bold tracking-tight text-foreground"
          >
            Evidence and assumptions
          </h2>
        </div>
        <div className="space-y-2">
          {degraded ? (
            <Notice>
              This snapshot is degraded because the forecast worker hit a resource limit. Treat the
              range as incomplete evidence.
            </Notice>
          ) : null}
          {insufficient ? (
            <Notice>
              Insufficient history: {forecast.sufficiency.observationCount} of{" "}
              {forecast.sufficiency.minimumRequired} required daily observations. Only scheduled
              cash flows are projected; variable spending is not estimated.
            </Notice>
          ) : null}
          {!rangeEligible && !insufficient ? (
            <Notice>
              The historical range is only validated for the 30-day horizon. For{" "}
              {forecast.horizonDays} days it is scaled from 30-day errors — read it as indicative,
              not calibrated.
            </Notice>
          ) : null}
          {summary.scheduleDriftMinor !== 0 ? (
            <Notice>
              Recurring streams or bills changed since this snapshot (
              {privacyMode ? "••" : formatSignedCompactMinor(summary.scheduleDriftMinor)} net). The
              path uses the live schedule; recompute to refresh the model.
            </Notice>
          ) : null}
        </div>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Fact label="Model">
            <span className="capitalize">{forecast.model.replaceAll("_", " ")}</span>
          </Fact>
          <Fact label="Range coverage">{coverageLabel(forecast.metrics.observedCoverageBps)}</Fact>
          <Fact label="Historical error">
            {forecast.metrics.maeMinor === null ? (
              "Not measured"
            ) : (
              <Money minor={forecast.metrics.maeMinor} />
            )}
          </Fact>
          <Fact label="Backtest origins">{forecast.metrics.evaluatedOriginCount}</Fact>
          <Fact label="As of (IST)">{formatTimestamp(forecast.asOf)}</Fact>
          <Fact label="Algorithm">v{forecast.modelVersion}</Fact>
        </dl>
        <p className="border-t border-line pt-3 text-xs leading-relaxed text-foreground-muted">
          Read-only decision support. Card purchases already inside a due bill, transfers, and
          recurring members are excluded from variable spend (
          {forecast.assumptions.excludedCreditCardPurchaseCount} card,{" "}
          {forecast.assumptions.excludedTransferCount} transfer,{" "}
          {forecast.assumptions.variableSpendExcludedRecurringCount} recurring rows).
        </p>
      </SpotlightCard>

      <SpotlightCard
        as="section"
        aria-labelledby="forecast-trend"
        spotlightColor="var(--color-chart-1)"
        spotlightSize={360}
        className="flex flex-col gap-3 p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
              Projection trend
            </p>
            <h2
              id="forecast-trend"
              className="mt-1.5 text-lg font-bold tracking-tight text-foreground"
            >
              How the forecast moved
            </h2>
            <p className="mt-1 text-xs text-foreground-muted">
              End-of-window estimate from each nightly snapshot.
            </p>
          </div>
          {trendDelta !== null ? (
            <span
              className={`tnum rounded-full px-2 py-0.5 font-mono text-2xs font-semibold ${
                trendDelta >= 0 ? "bg-income/12 text-income" : "bg-expense/12 text-expense"
              }`}
            >
              {privacyMode ? "••" : formatSignedCompactMinor(trendDelta)}
            </span>
          ) : null}
        </div>
        {trend.length > 1 ? (
          <div
            role="img"
            aria-label="Projected end balance across recent forecast snapshots"
            className="h-[150px] w-full min-w-0"
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 320, height: 150 }}
            >
              <AreaChart data={trend} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
                <XAxis dataKey="label" hide />
                <YAxis hide domain={["dataMin", "dataMax"]} />
                <Tooltip
                  cursor={{ stroke: "var(--color-line-strong)", strokeDasharray: "3 3" }}
                  formatter={(value) =>
                    privacyMode || typeof value !== "number"
                      ? "₹ ••••"
                      : formatSignedCompactMinor(Math.round(value))
                  }
                  contentStyle={{
                    background: "var(--color-surface-elevated)",
                    border: "1px solid var(--color-line)",
                    borderRadius: 12,
                    fontSize: 12
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="pointMinor"
                  name="Projected end"
                  stroke="var(--color-chart-1)"
                  strokeWidth={2}
                  fill="var(--color-chart-1)"
                  fillOpacity={0.12}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line bg-surface-muted/30 p-4 text-xs text-foreground-muted">
            The trend appears once a second nightly snapshot exists for this horizon.
          </p>
        )}
      </SpotlightCard>
    </div>
  );
}
