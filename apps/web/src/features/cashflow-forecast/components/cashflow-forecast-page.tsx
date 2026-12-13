import { formatSignedCompactMinor, type CashflowForecastSnapshot } from "@treasury-ops/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { BorderGlow, CountUp, SpotlightCard } from "@/components/bits";
import { Money, SignedMoney } from "@/components/ui/money";

import type { CashflowForecasts } from "../server/get-cashflow-forecasts";
import { CashflowForecastChart, type ForecastTrajectoryPoint } from "./cashflow-forecast-chart";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});
const timestampFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata"
});

type Horizon = 30 | 60 | 90;
type CashflowForecastPageProps = Readonly<{ forecasts: CashflowForecasts; selectedDays: Horizon }>;

function coverageLabel(coverageBps: number | null): string {
  if (coverageBps === null) return "Not measured";
  return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(coverageBps / 100)}%`;
}

function modelLabel(model: CashflowForecastSnapshot["model"]): string {
  return model.replaceAll("_", " ");
}

function shortfallDate(value: string): string {
  return dateFormatter.format(new Date(`${value}T00:00:00+05:30`));
}

function isSupported(
  snapshot: CashflowForecastSnapshot | null
): snapshot is CashflowForecastSnapshot {
  return (
    snapshot !== null &&
    snapshot.metrics.eligibleForHorizon &&
    snapshot.metrics.observedCoverageBps !== null &&
    snapshot.metrics.evaluatedOriginCount > 0
  );
}

function buildTrajectoryPoints(
  forecasts: CashflowForecasts,
  activeForecast: CashflowForecastSnapshot
): readonly ForecastTrajectoryPoint[] {
  const points: ForecastTrajectoryPoint[] = [
    {
      label: "Today",
      pointMinor: activeForecast.assumptions.liquidBalanceMinor,
      lowerMinor: activeForecast.assumptions.liquidBalanceMinor,
      upperMinor: activeForecast.assumptions.liquidBalanceMinor
    }
  ];

  const entries: ReadonlyArray<readonly [Horizon, CashflowForecastSnapshot | null]> = [
    [30, forecasts.thirtyDay],
    [60, forecasts.sixtyDay],
    [90, forecasts.ninetyDay]
  ];

  for (const [days, snap] of entries) {
    if (snap === null) continue;
    if (days === activeForecast.horizonDays || isSupported(snap)) {
      points.push({
        label: `${days} days`,
        pointMinor: snap.pointBalanceMinor,
        lowerMinor: snap.range.lowerMinor,
        upperMinor: snap.range.upperMinor
      });
    }
  }

  return points;
}

function ForecastTabs({ forecasts, selectedDays }: CashflowForecastPageProps): ReactNode {
  const choices: readonly Horizon[] = [30, 60, 90];
  const byHorizon: Record<Horizon, CashflowForecastSnapshot | null> = {
    30: forecasts.thirtyDay,
    60: forecasts.sixtyDay,
    90: forecasts.ninetyDay
  };
  return (
    <nav
      aria-label="Cash-flow forecast horizon"
      className="inline-flex items-center gap-0.5 rounded-full border border-line bg-surface-muted/80 p-1 backdrop-blur-sm"
    >
      {choices.map((days) => {
        const supported = days === 30 || isSupported(byHorizon[days]);
        if (!supported) return null;
        const active = days === selectedDays;
        return (
          <Link
            key={days}
            href={`/cash-flow?days=${days}`}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              active
                ? "border border-line-strong bg-surface-elevated text-foreground shadow-sm"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            {days} days
          </Link>
        );
      })}
    </nav>
  );
}

function UnavailableForecast({
  title,
  description
}: Readonly<{ title: string; description: string }>): ReactNode {
  return (
    <SpotlightCard
      as="section"
      aria-labelledby="cash-flow-status"
      spotlightColor="var(--color-accent)"
      spotlightSize={440}
      className="p-6 sm:p-8"
    >
      <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
        Planning · read-only
      </p>
      <h2 id="cash-flow-status" className="mt-2 text-lg font-bold tracking-tight text-foreground">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted">{description}</p>
    </SpotlightCard>
  );
}

function ForecastDetails({
  forecast,
  trajectoryPoints
}: Readonly<{
  forecast: CashflowForecastSnapshot;
  trajectoryPoints: readonly ForecastTrajectoryPoint[];
}>): ReactNode {
  const degraded = forecast.resources.outcome.status === "degraded";
  const insufficient = forecast.sufficiency.status === "insufficient";
  return (
    <>
      {degraded ? (
        <p
          role="status"
          className="rounded-2xl border border-warning/35 bg-warning/10 p-4 text-sm text-foreground backdrop-blur-sm"
        >
          This snapshot is degraded because the forecast worker reached a resource limit. Treat the
          range as incomplete evidence.
        </p>
      ) : null}
      {insufficient ? (
        <p
          role="status"
          className="rounded-2xl border border-warning/35 bg-warning/10 p-4 text-sm text-foreground backdrop-blur-sm"
        >
          Insufficient history: {forecast.sufficiency.observationCount} of{" "}
          {forecast.sufficiency.minimumRequired} required daily observations are available. Only
          known scheduled cash flows are included; variable spending is not estimated.
        </p>
      ) : null}

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SpotlightCard spotlightColor="var(--color-chart-1)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Starting Liquid Cash
          </p>
          <p className="tnum mt-2 font-mono text-2xl font-bold text-foreground">
            <CountUp
              value={forecast.assumptions.liquidBalanceMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          </p>
          <p className="mt-1 text-xs text-foreground-muted">Current liquid balance anchor</p>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor={
            forecast.pointBalanceMinor >= 0 ? "var(--color-income)" : "var(--color-expense)"
          }
          className="p-5"
        >
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            {forecast.horizonDays}-Day Projected
          </p>
          <p className="tnum mt-2 font-mono text-2xl font-bold text-foreground">
            <CountUp
              value={forecast.pointBalanceMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          </p>
          <p className="mt-1 text-xs text-foreground-muted">Point estimate end of window</p>
        </SpotlightCard>

        <SpotlightCard spotlightColor="var(--color-accent)" className="p-5">
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Net Horizon Delta
          </p>
          <p
            className={`tnum mt-2 font-mono text-2xl font-bold ${
              forecast.pointBalanceMinor - forecast.assumptions.liquidBalanceMinor >= 0
                ? "text-income"
                : "text-expense"
            }`}
          >
            <CountUp
              value={(forecast.pointBalanceMinor - forecast.assumptions.liquidBalanceMinor) / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            Expected change over {forecast.horizonDays}d
          </p>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor={
            forecast.shortfall.hasPotentialShortfall
              ? "var(--color-expense)"
              : "var(--color-chart-4)"
          }
          className="p-5"
        >
          <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
            Conservative Floor
          </p>
          <p className="tnum mt-2 font-mono text-2xl font-bold text-foreground">
            <CountUp
              value={forecast.range.lowerMinor / 100}
              format={(v: number) => formatSignedCompactMinor(Math.round(v * 100))}
            />
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            {forecast.shortfall.hasPotentialShortfall
              ? "Shortfall warning triggered"
              : "Calibrated lower bound"}
          </p>
        </SpotlightCard>
      </div>

      <SpotlightCard
        as="section"
        aria-labelledby="forecast-result"
        spotlightColor={
          forecast.pointBalanceMinor < 0 ? "var(--color-expense)" : "var(--color-income)"
        }
        spotlightSize={480}
        className="p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
              {forecast.horizonDays}-day projection
            </p>
            <h2
              id="forecast-result"
              className="mt-1.5 text-lg font-bold tracking-tight text-foreground"
            >
              Projected balance
            </h2>
            <p className="mt-1 text-sm text-foreground-muted">
              Point estimate at the end of this horizon.
            </p>
          </div>
          <SignedMoney minor={forecast.pointBalanceMinor} size="hero" />
        </div>
        <div className="mt-6 grid gap-3.5 border-t border-line pt-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
            <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Historical range
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              A calibrated range from past forecast errors; it is not a guarantee.
            </p>
            <p
              className="tnum mt-3 flex flex-wrap items-center gap-2 text-lg font-semibold text-foreground"
              aria-label="Projected balance range"
            >
              <SignedMoney minor={forecast.range.lowerMinor} size="lg" />{" "}
              <span aria-hidden="true" className="text-sm text-foreground-muted">
                to
              </span>{" "}
              <SignedMoney minor={forecast.range.upperMinor} size="lg" />
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
            <p className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Observed range coverage
            </p>
            <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground">
              {coverageLabel(forecast.metrics.observedCoverageBps)}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              Measured across {forecast.metrics.evaluatedOriginCount} historical forecast origins.
            </p>
          </div>
        </div>
      </SpotlightCard>

      <CashflowForecastChart points={trajectoryPoints} />

      <SpotlightCard
        as="section"
        aria-labelledby="forecast-components"
        spotlightColor="var(--color-accent)"
        spotlightSize={460}
        className="p-5 sm:p-6"
      >
        <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
          Cash-flow drivers
        </p>
        <h2
          id="forecast-components"
          className="mt-1.5 text-lg font-bold tracking-tight text-foreground"
        >
          What this view includes
        </h2>
        <dl className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Liquid cash today
            </dt>
            <dd className="mt-2">
              <SignedMoney minor={forecast.assumptions.liquidBalanceMinor} size="lg" />
            </dd>
            <p className="mt-1.5 text-xs text-foreground-muted">
              Excludes investment balances and available credit.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Recurring inflows
            </dt>
            <dd className="mt-2">
              <Money
                minor={forecast.assumptions.knownRecurringInflowMinor}
                variant="income"
                signed
                size="lg"
              />
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Recurring outflows
            </dt>
            <dd className="mt-2">
              <Money
                minor={forecast.assumptions.knownRecurringOutflowMinor}
                variant="expense"
                signed
                size="lg"
              />
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-4">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Bills due
            </dt>
            <dd className="mt-2">
              <Money
                minor={forecast.assumptions.creditCardBillsDueMinor}
                variant="expense"
                signed
                size="lg"
              />
            </dd>
            <p className="mt-1.5 text-xs text-foreground-muted">
              Card purchases already represented in a due bill are excluded.
            </p>
          </div>
        </dl>
        <p className="mt-5 border-t border-line pt-4 text-sm text-foreground-muted">
          <span className="font-semibold text-foreground">Variable spending:</span> included in the
          point estimate and historical range when history is sufficient. The API intentionally does
          not expose a separate variable-spend amount.
        </p>
      </SpotlightCard>

      <SpotlightCard
        as="section"
        aria-labelledby="forecast-evidence"
        spotlightColor="var(--color-chart-4)"
        spotlightSize={440}
        className="p-5 sm:p-6"
      >
        <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
          Model telemetry
        </p>
        <h2
          id="forecast-evidence"
          className="mt-1.5 text-lg font-bold tracking-tight text-foreground"
        >
          Evidence and assumptions
        </h2>
        <dl className="mt-4 grid gap-3.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              As of (Asia/Kolkata)
            </dt>
            <dd className="tnum mt-1.5 font-medium text-foreground">
              {timestampFormatter.format(forecast.asOf)}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Data sufficiency
            </dt>
            <dd className="tnum mt-1.5 font-medium text-foreground">
              {forecast.sufficiency.status === "sufficient"
                ? `${forecast.sufficiency.observationCount} observations (minimum ${forecast.sufficiency.minimumRequired})`
                : `${forecast.sufficiency.observationCount} observations; ${forecast.sufficiency.reason.replaceAll("_", " ")}`}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Model
            </dt>
            <dd className="mt-1.5 font-medium capitalize text-foreground">
              {modelLabel(forecast.model)}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Algorithm version
            </dt>
            <dd className="tnum mt-1.5 font-mono font-medium text-foreground">
              v{forecast.modelVersion}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Historical error
            </dt>
            <dd className="mt-1.5 font-medium text-foreground">
              {forecast.metrics.maeMinor === null ? (
                "Not measured"
              ) : (
                <Money minor={forecast.metrics.maeMinor} />
              )}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-surface-muted/45 p-3.5">
            <dt className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase">
              Snapshot computed
            </dt>
            <dd className="tnum mt-1.5 font-medium text-foreground">
              {timestampFormatter.format(forecast.computedAt)}
            </dd>
          </div>
        </dl>
      </SpotlightCard>

      {forecast.shortfall.hasPotentialShortfall &&
      forecast.shortfall.firstPotentialShortfallDate !== null ? (
        <SpotlightCard
          as="section"
          aria-labelledby="shortfall-heading"
          spotlightColor="var(--color-expense)"
          spotlightSize={440}
          className="border-expense/40 bg-expense/10 p-5 sm:p-6"
        >
          <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-expense uppercase">
            Conservative bound alert
          </p>
          <h2 id="shortfall-heading" className="mt-1.5 text-lg font-bold text-foreground">
            Potential cash shortfall
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
            The conservative end of the historical range reaches{" "}
            <SignedMoney minor={forecast.shortfall.conservativeBalanceMinor} /> by{" "}
            {shortfallDate(forecast.shortfall.firstPotentialShortfallDate)}. This is read-only
            decision support, not a recommendation or an automatic action.
          </p>
        </SpotlightCard>
      ) : null}
    </>
  );
}

export function CashflowForecastPage({
  forecasts,
  selectedDays
}: CashflowForecastPageProps): ReactNode {
  const selected =
    selectedDays === 30
      ? forecasts.thirtyDay
      : selectedDays === 60
        ? forecasts.sixtyDay
        : forecasts.ninetyDay;
  const fallback = forecasts.thirtyDay;
  if (selected === null && fallback === null) {
    return (
      <UnavailableForecast
        title="Cash-flow forecast is not ready"
        description="No forecast snapshot is available yet. This read-only view will appear after the forecast worker has enough current data to save a snapshot."
      />
    );
  }
  const forecast = selected ?? fallback;
  if (forecast === null) return null;
  const trajectoryPoints = buildTrajectoryPoints(forecasts, forecast);

  return (
    <section className="space-y-5">
      <div className="space-y-2">
        <BorderGlow className="w-full">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
                Planning · Read-only forecast
              </p>
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Cash-flow forecast
              </h1>
            </div>
            <ForecastTabs forecasts={forecasts} selectedDays={forecast.horizonDays} />
          </div>
        </BorderGlow>
        <p className="px-1 text-xs text-foreground-muted">
          A personal projection based on your posted history, confirmed recurring cash flows, and
          bills due. It does not move money, send notifications, or provide individualized financial
          advice.
        </p>
        {(forecasts.sixtyDay !== null && !isSupported(forecasts.sixtyDay)) ||
        (forecasts.ninetyDay !== null && !isSupported(forecasts.ninetyDay)) ? (
          <p className="text-xs text-foreground-muted">
            Longer horizons remain hidden until their own measured accuracy and coverage meet the
            backend eligibility criteria.
          </p>
        ) : null}
      </div>
      <ForecastDetails forecast={forecast} trajectoryPoints={trajectoryPoints} />
    </section>
  );
}
