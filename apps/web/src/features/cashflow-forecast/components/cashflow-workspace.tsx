"use client";

import type { CashflowForecastHorizon, CashflowForecastOverview } from "@treasury-ops/shared";
import { CalendarClock, Receipt, RefreshCw, Repeat } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { RubberSegment } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/lib/toast";

import { useCashflowOverview, useRecomputeCashflowForecast } from "../hooks/use-cashflow-overview";
import {
  HORIZON_OPTIONS,
  horizonOptionValue,
  isSnapshotStale,
  parseHorizon,
  snapshotAge,
  type EventFilter
} from "../model/cashflow-view";
import { CashflowEventsPanel } from "./cashflow-events-panel";
import { CashflowEvidencePanel } from "./cashflow-evidence-panel";
import { CashflowForecastChart } from "./cashflow-forecast-chart";
import { CashflowKpiStrip } from "./cashflow-kpi-strip";
import { CashflowRunwayHero } from "./cashflow-runway-hero";

const POLL_INTERVAL_MS = 4_000;
const POLL_TIMEOUT_MS = 60_000;

export type CashflowWorkspaceProps = Readonly<{
  initialDays: CashflowForecastHorizon;
  initialOverview: CashflowForecastOverview | null;
}>;

function lastComputedAt(overview: CashflowForecastOverview | undefined | null): number | null {
  return overview?.status === "ready" ? overview.forecast.computedAt.getTime() : null;
}

export function CashflowWorkspace({
  initialDays,
  initialOverview
}: CashflowWorkspaceProps): ReactNode {
  const [days, setDays] = useState<CashflowForecastHorizon>(initialDays);
  const [eventFilter, setEventFilter] = useState<EventFilter>("all");
  // Polling stops once a snapshot other than `baseline` (the one on screen at click time) lands.
  const [awaiting, setAwaiting] = useState<Readonly<{
    since: number;
    baseline: number | null;
  }> | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const overviewQuery = useCashflowOverview(days, {
    ...(days === initialDays ? { initialData: initialOverview } : {}),
    refetchInterval: awaiting === null ? false : POLL_INTERVAL_MS
  });
  const recompute = useRecomputeCashflowForecast();
  const overview = overviewQuery.data ?? (days === initialDays ? initialOverview : null);

  const computedAt = lastComputedAt(overview);
  useEffect(() => {
    if (awaiting === null) return;
    if (computedAt !== null && computedAt !== awaiting.baseline) {
      setAwaiting(null);
      toast.success("Forecast updated", { description: "A fresh snapshot is in." });
      return;
    }
    const timer = window.setTimeout(
      () => {
        setAwaiting(null);
        toast.info("Recompute still running", {
          description: "The worker has not finished yet — check back in a minute."
        });
      },
      Math.max(0, awaiting.since + POLL_TIMEOUT_MS - Date.now())
    );
    return () => window.clearTimeout(timer);
  }, [awaiting, computedAt]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const changeHorizon = (value: string): void => {
    const next = parseHorizon(value);
    setDays(next);
    setEventFilter("all");
    const url = new URL(window.location.href);
    url.searchParams.set("days", String(next));
    window.history.replaceState(null, "", url);
  };

  const startRecompute = (): void => {
    const baseline = computedAt;
    recompute.mutate(undefined, {
      onSuccess: () => {
        setAwaiting({ since: Date.now(), baseline });
        toast.info("Forecast recompute queued", {
          description: "All three horizons are being recalculated."
        });
      },
      onError: (error) => {
        toast.error("Could not queue a recompute", { description: error.message });
      }
    });
  };

  const isAwaiting = awaiting !== null;
  const ready = overview?.status === "ready" ? overview : null;
  const stale = ready !== null && isSnapshotStale(ready.forecast.computedAt, new Date(now));
  const selectedHorizon = overview?.horizons.find((horizon) => horizon.horizonDays === days);
  const showingFallback = ready !== null && ready.horizonDays !== days;
  const rangeEligible =
    ready?.horizons.find((horizon) => horizon.horizonDays === ready.horizonDays)?.eligible ?? false;

  return (
    <section className="flex flex-col gap-6 pt-2 animate-fade-in">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Cash-flow forecast
          </h1>
          <RubberSegment
            options={HORIZON_OPTIONS}
            value={horizonOptionValue(days)}
            onChange={changeHorizon}
            ariaLabel="Forecast horizon"
            size="sm"
          />
          {ready !== null ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-2xs font-semibold ${
                stale
                  ? "border-warning/40 bg-warning/10 text-warning"
                  : "border-line bg-surface-muted/60 text-foreground-muted"
              }`}
              title={`Snapshot computed ${ready.forecast.computedAt.toISOString()}`}
              suppressHydrationWarning
            >
              <CalendarClock className="h-3 w-3" aria-hidden="true" />
              {stale ? "Stale · " : "Updated "}
              {snapshotAge(ready.forecast.computedAt, new Date(now))}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/recurring"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            <Repeat className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Recurring
          </Link>
          <Link
            href="/bills"
            className="hidden items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground sm:inline-flex"
          >
            <Receipt className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
            Card bills
          </Link>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={startRecompute}
            isLoading={recompute.isPending || isAwaiting}
            disabled={recompute.isPending || isAwaiting}
          >
            <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isAwaiting ? "Recomputing…" : "Recompute"}</span>
          </Button>
        </div>
      </header>

      {showingFallback ? (
        <p
          role="status"
          className="rounded-2xl border border-line bg-surface-muted/50 px-4 py-3 text-xs text-foreground-muted"
        >
          {selectedHorizon?.available === true
            ? `The ${days}-day snapshot is unavailable; showing ${ready.horizonDays} days.`
            : `No ${days}-day snapshot has been computed yet — showing ${ready.horizonDays} days. Recompute to generate all horizons now.`}
        </p>
      ) : null}

      {overview === null ? (
        overviewQuery.isError ? (
          <EmptyState
            title="Could not load the cash-flow forecast"
            description="The forecast service did not respond. Retry in a moment."
            action={
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  void overviewQuery.refetch();
                }}
              >
                Retry
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-28 animate-pulse rounded-3xl border border-line bg-panel"
              />
            ))}
          </div>
        )
      ) : ready === null ? (
        <EmptyState
          title="Cash-flow forecast is not ready yet"
          description="No forecast snapshot exists yet. Snapshots are computed nightly from your posted history, confirmed recurring streams, and card bills — or recompute now."
          action={
            <Button
              type="button"
              onClick={startRecompute}
              isLoading={recompute.isPending || isAwaiting}
              disabled={recompute.isPending || isAwaiting}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Compute forecast</span>
            </Button>
          }
        />
      ) : (
        <>
          <CashflowKpiStrip summary={ready.summary} horizonDays={ready.horizonDays} />
          <CashflowRunwayHero
            summary={ready.summary}
            events={ready.events}
            horizonDays={ready.horizonDays}
            activeFilter={eventFilter}
            onSelectFilter={setEventFilter}
          />
          <CashflowForecastChart
            path={ready.path}
            events={ready.events}
            lowestDate={ready.summary.lowestBalance.date}
            rangeEligible={rangeEligible}
          />
          <CashflowEventsPanel
            events={ready.events}
            filter={eventFilter}
            onFilterChange={setEventFilter}
          />
          <CashflowEvidencePanel
            forecast={ready.forecast}
            summary={ready.summary}
            history={ready.history}
            rangeEligible={rangeEligible}
          />
          <p className="px-1 text-xs text-foreground-muted">
            A personal projection from posted history, confirmed recurring cash flows, and card
            bills due. It never moves money or sends notifications, and it is not individualized
            financial advice.
          </p>
        </>
      )}
    </section>
  );
}
