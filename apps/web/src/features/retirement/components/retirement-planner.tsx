"use client";

import {
  formatMinor,
  formatMinorInput,
  formatSignedCompactMinor,
  parseMinor,
  type RetirementBaseline,
  type RetirementCustomMilestone,
  type RetirementPreset,
  type RetirementSimulateRequest,
  type RetirementSimulateResponse
} from "@treasury-ops/shared";
import {
  ArrowLeft,
  Clock,
  Compass,
  Coins,
  Info,
  PiggyBank,
  Settings,
  Sparkles,
  TrendingUp
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";

import { BlurText, BorderGlow, CountUp, SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

import { useRetirementSimulation } from "../hooks/use-retirement-planner";
import { LifestyleMilestonesPanel } from "./lifestyle-milestones-panel";
import { RetirementCharts } from "./retirement-charts";

const WISHLIST_STORAGE_KEY = "treasury-ops-retirement-wishlist-v1";

type CompactMoneyInputProps = Readonly<{
  label: string;
  valueMinor: number;
  onChangeMinor: (minor: number) => void;
  helper?: string;
}>;

function CompactMoneyInput({
  label,
  valueMinor,
  onChangeMinor,
  helper
}: CompactMoneyInputProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const id = useId();
  const [draft, setDraft] = useState(() => formatMinorInput(valueMinor));
  const [error, setError] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const isMasked = privacyMode && !isFocused;

  useEffect(() => {
    setDraft(formatMinorInput(valueMinor));
    setError(null);
  }, [valueMinor]);

  function commit(): void {
    const trimmed = draft.trim();
    if (trimmed === "") {
      onChangeMinor(0);
      setError(null);
      return;
    }
    try {
      const parsed = parseMinor(trimmed);
      onChangeMinor(parsed);
      setError(null);
    } catch (caught: unknown) {
      setError(caught instanceof RangeError ? caught.message : "Enter a valid INR amount");
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 font-mono text-sm font-semibold text-foreground-muted">
          ₹
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={isMasked ? "••••••" : draft}
          onFocus={() => setIsFocused(true)}
          onChange={(event) => {
            if (!isMasked) setDraft(event.target.value);
          }}
          onBlur={() => {
            setIsFocused(false);
            commit();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
          }}
          aria-invalid={error !== null ? true : undefined}
          className="tnum w-full rounded-xl border border-border bg-surface py-2 pr-3 pl-7 font-mono text-base font-semibold text-foreground transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
        />
      </div>
      {error !== null ? (
        <p role="alert" className="font-mono text-2xs text-expense">
          {error}
        </p>
      ) : helper !== undefined ? (
        <p className="text-2xs text-foreground-muted">{helper}</p>
      ) : null}
    </div>
  );
}

type SliderControlProps = Readonly<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  helper?: string;
  onChange: (value: number) => void;
}>;

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  helper,
  onChange
}: SliderControlProps): ReactNode {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase"
        >
          {label}
        </label>
        <span className="tnum font-mono text-xs font-bold text-foreground">{displayValue}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-muted accent-[var(--color-accent)]"
      />
      {helper !== undefined ? <p className="text-2xs text-foreground-muted">{helper}</p> : null}
    </div>
  );
}

function formatBpsPct(bps: number): string {
  const whole = Math.floor(bps / 100);
  const frac = bps % 100;
  return frac === 0 ? `${whole}%` : `${(bps / 100).toFixed(1)}%`;
}

function clampSavingsRatePct(monthlySavingsMinor: number, salaryMinor: number): number {
  if (salaryMinor <= 0) return 30;
  const pct = Math.round((monthlySavingsMinor / salaryMinor) * 100);
  return Math.min(85, Math.max(1, pct));
}

export type RetirementPlannerProps = Readonly<{
  initialBaseline: RetirementBaseline | null;
  initialSimulation: RetirementSimulateResponse | null;
}>;

const FALLBACK_SIMULATION_INPUT: RetirementSimulateRequest = {
  netMonthlySalaryMinor: 100_000_00,
  monthlySavingsMinor: 30_000_00,
  currentCorpusMinor: 0,
  horizonYears: 20,
  expectedReturnBps: 1_200,
  inflationBps: 600,
  annualStepUpBps: 500,
  passiveYieldBps: 400,
  targetMonthlyExpenseMinor: 40_000_00
};

export function RetirementPlanner({
  initialBaseline,
  initialSimulation
}: RetirementPlannerProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [params, setParams] = useState<RetirementSimulateRequest>(
    () => initialBaseline?.suggestedSimulation ?? FALLBACK_SIMULATION_INPUT
  );
  const [customMilestones, setCustomMilestones] = useState<readonly RetirementCustomMilestone[]>(
    []
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (raw === null) return;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (item): item is RetirementCustomMilestone =>
            typeof item === "object" &&
            item !== null &&
            "id" in item &&
            typeof item.id === "string" &&
            "name" in item &&
            typeof item.name === "string" &&
            "priceMinor" in item &&
            typeof item.priceMinor === "number" &&
            Number.isSafeInteger(item.priceMinor) &&
            item.priceMinor > 0
        );
        if (valid.length > 0) {
          setCustomMilestones(valid.slice(0, 10));
        }
      }
    } catch {
      // Ignore malformed localStorage wishlist
    }
  }, []);

  const [debouncedParams, setDebouncedParams] = useState<RetirementSimulateRequest>(params);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedParams(
        customMilestones.length > 0
          ? { ...params, customMilestones: [...customMilestones] }
          : params
      );
    }, 140);
    return () => window.clearTimeout(timer);
  }, [params, customMilestones]);

  function handleAddCustomMilestone(item: RetirementCustomMilestone): void {
    setCustomMilestones((current) => {
      const next = [...current, item].slice(0, 10);
      try {
        window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  function handleRemoveCustomMilestone(id: string): void {
    setCustomMilestones((current) => {
      const next = current.filter((item) => item.id !== id);
      try {
        window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  const simulationQuery = useRetirementSimulation(debouncedParams, initialSimulation);
  const simulation = simulationQuery.data ?? initialSimulation;

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);
  const fmtExact = (minor: number): string => (privacyMode ? "₹ ••••••" : formatMinor(minor));

  const currentSavingsRatePct = clampSavingsRatePct(
    params.monthlySavingsMinor,
    params.netMonthlySalaryMinor
  );

  function applySavingsRatePct(pct: number): void {
    setParams((current) => {
      const nextMonthly =
        current.netMonthlySalaryMinor > 0
          ? Math.round((current.netMonthlySalaryMinor * pct) / 100)
          : current.monthlySavingsMinor;
      return { ...current, monthlySavingsMinor: nextMonthly };
    });
  }

  function applyPreset(preset: RetirementPreset): void {
    setParams((current) => ({
      ...current,
      expectedReturnBps: preset.expectedReturnBps,
      inflationBps: preset.inflationBps,
      passiveYieldBps: preset.passiveYieldBps,
      annualStepUpBps: preset.annualStepUpBps
    }));
  }

  const activePresetId =
    initialBaseline?.presets.find(
      (preset) =>
        preset.expectedReturnBps === params.expectedReturnBps &&
        preset.inflationBps === params.inflationBps &&
        preset.passiveYieldBps === params.passiveYieldBps &&
        preset.annualStepUpBps === params.annualStepUpBps
    )?.id ?? null;

  return (
    <section className="flex flex-col gap-6 pt-2">
      {/* Page Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
            Freedom &amp; Corpus Simulator
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            <BlurText text="Salary to retirement passive income" />
          </h1>
          <p className="text-sm text-foreground-muted">
            Model how much you save from your salary, the retirement corpus it compounds into, and
            the monthly passive income it can generate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            <Settings className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Salary settings
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface-elevated px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Dashboard
          </Link>
        </div>
      </header>

      {/* Baseline Context Strip */}
      {initialBaseline !== null ? (
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-panel px-4 py-3 text-xs backdrop-blur-md">
          <span className="font-mono text-2xs font-semibold tracking-wider text-accent uppercase">
            Your TreasuryOps Baseline:
          </span>
          <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-1 text-foreground-muted">
            Salary:{" "}
            <strong className="tnum font-semibold text-foreground">
              {initialBaseline.salarySource === "none"
                ? "Not set"
                : `${fmtCompact(initialBaseline.netMonthlySalaryMinor)}/mo`}
            </strong>
          </span>
          <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-1 text-foreground-muted">
            Invested Corpus:{" "}
            <strong className="tnum font-semibold text-foreground">
              {fmtCompact(initialBaseline.currentInvestedCorpusMinor)}
            </strong>
          </span>
          <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-1 text-foreground-muted">
            Avg Spend:{" "}
            <strong className="tnum font-semibold text-foreground">
              {fmtCompact(initialBaseline.averageMonthlySpendMinor)}/mo
            </strong>
          </span>
          {initialBaseline.observedSavingsRatePct !== null ? (
            <span className="rounded-full border border-line bg-surface-muted/60 px-2.5 py-1 text-foreground-muted">
              Observed Savings Rate:{" "}
              <strong className="tnum font-semibold text-income">
                {initialBaseline.observedSavingsRatePct.toFixed(1)}%
              </strong>
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setParams(initialBaseline.suggestedSimulation)}
            className="ml-auto rounded-full border border-line-strong bg-surface-elevated px-3 py-1 text-2xs font-semibold text-foreground transition-colors hover:border-accent"
          >
            Reset to my baseline
          </button>
        </div>
      ) : null}

      {/* Interactive Simulator Controls */}
      <BorderGlow glowColor="var(--color-accent)">
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
                Savings &amp; Growth Levers
              </p>
              <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
                If I save this much from my salary…
              </h2>
            </div>

            {initialBaseline !== null && initialBaseline.presets.length > 0 ? (
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Return presets"
              >
                {initialBaseline.presets.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      title={preset.description}
                      aria-pressed={active}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-accent text-accent-foreground"
                          : "border border-line bg-surface-muted/50 text-foreground-muted hover:border-line-strong hover:text-foreground"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Primary Inputs: Salary, Monthly Savings, Target Retirement Expense */}
          <div className="grid gap-4 md:grid-cols-3">
            <CompactMoneyInput
              label="Net Monthly Salary"
              valueMinor={params.netMonthlySalaryMinor}
              onChangeMinor={(nextSalary) =>
                setParams((current) => ({ ...current, netMonthlySalaryMinor: nextSalary }))
              }
              helper="Take-home pay used to compute savings rate"
            />

            <div className="flex flex-col gap-2">
              <CompactMoneyInput
                label={`Monthly Savings (${params.netMonthlySalaryMinor > 0 ? `${currentSavingsRatePct}% of salary` : "custom"})`}
                valueMinor={params.monthlySavingsMinor}
                onChangeMinor={(nextSavings) =>
                  setParams((current) => ({ ...current, monthlySavingsMinor: nextSavings }))
                }
              />
              {params.netMonthlySalaryMinor > 0 ? (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    aria-label="Savings percentage of salary"
                    min={5}
                    max={80}
                    step={1}
                    value={Math.min(80, Math.max(5, currentSavingsRatePct))}
                    onChange={(event) => applySavingsRatePct(Number(event.target.value))}
                    className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-surface-muted accent-[var(--color-income)]"
                  />
                  <span className="tnum min-w-[40px] text-right font-mono text-2xs font-bold text-income">
                    {currentSavingsRatePct}%
                  </span>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <CompactMoneyInput
                label="Target Monthly Expense (Today's ₹)"
                valueMinor={params.targetMonthlyExpenseMinor}
                onChangeMinor={(nextExpense) =>
                  setParams((current) => ({ ...current, targetMonthlyExpenseMinor: nextExpense }))
                }
                helper="Living expenses you want passive income to cover"
              />
              {initialBaseline !== null &&
              (initialBaseline.essentialMonthlyBurnMinor > 0 ||
                initialBaseline.averageMonthlySpendMinor > 0) ? (
                <div className="flex flex-wrap gap-1.5">
                  {initialBaseline.essentialMonthlyBurnMinor > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setParams((current) => ({
                          ...current,
                          targetMonthlyExpenseMinor: initialBaseline.essentialMonthlyBurnMinor
                        }))
                      }
                      className="rounded-full border border-line bg-surface-muted/50 px-2.5 py-0.5 text-2xs font-medium text-foreground-muted hover:border-accent hover:text-foreground"
                    >
                      Use essential burn ({fmtCompact(initialBaseline.essentialMonthlyBurnMinor)})
                    </button>
                  ) : null}
                  {initialBaseline.averageMonthlySpendMinor > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setParams((current) => ({
                          ...current,
                          targetMonthlyExpenseMinor: initialBaseline.averageMonthlySpendMinor
                        }))
                      }
                      className="rounded-full border border-line bg-surface-muted/50 px-2.5 py-0.5 text-2xs font-medium text-foreground-muted hover:border-accent hover:text-foreground"
                    >
                      Use avg spend ({fmtCompact(initialBaseline.averageMonthlySpendMinor)})
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* Secondary Inputs: Starting Corpus + Sliders */}
          <div className="grid gap-4 border-t border-line/60 pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <CompactMoneyInput
              label="Starting Corpus"
              valueMinor={params.currentCorpusMinor}
              onChangeMinor={(nextCorpus) =>
                setParams((current) => ({ ...current, currentCorpusMinor: nextCorpus }))
              }
            />

            <SliderControl
              label="Horizon"
              value={params.horizonYears}
              min={1}
              max={45}
              step={1}
              displayValue={`${params.horizonYears} yrs`}
              onChange={(horizonYears) => setParams((current) => ({ ...current, horizonYears }))}
            />

            <SliderControl
              label="Expected Return"
              value={params.expectedReturnBps}
              min={400}
              max={2000}
              step={50}
              displayValue={`${formatBpsPct(params.expectedReturnBps)} p.a.`}
              onChange={(expectedReturnBps) =>
                setParams((current) => ({ ...current, expectedReturnBps }))
              }
            />

            <SliderControl
              label="Annual Step-Up"
              value={params.annualStepUpBps}
              min={0}
              max={2000}
              step={100}
              displayValue={`${formatBpsPct(params.annualStepUpBps)}/yr`}
              helper="Raise savings each year"
              onChange={(annualStepUpBps) =>
                setParams((current) => ({ ...current, annualStepUpBps }))
              }
            />

            <SliderControl
              label="Inflation"
              value={params.inflationBps}
              min={200}
              max={1200}
              step={50}
              displayValue={`${formatBpsPct(params.inflationBps)} p.a.`}
              onChange={(inflationBps) => setParams((current) => ({ ...current, inflationBps }))}
            />

            <SliderControl
              label="Passive Yield / SWR"
              value={params.passiveYieldBps}
              min={200}
              max={1200}
              step={50}
              displayValue={`${formatBpsPct(params.passiveYieldBps)} p.a.`}
              helper="4% classic SWR · 6% yield"
              onChange={(passiveYieldBps) =>
                setParams((current) => ({ ...current, passiveYieldBps }))
              }
            />
          </div>
        </div>
      </BorderGlow>

      {/* Simulation Output */}
      {simulation !== null ? (
        <>
          {/* 4 Hero Outcome KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* 1. Total Saved */}
            <SpotlightCard
              spotlightColor="var(--color-accent)"
              spotlightSize={300}
              className="flex flex-col justify-between gap-3 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
                  You Save ({simulation.input.horizonYears} Yrs)
                </span>
                <PiggyBank className="h-4 w-4 text-accent" aria-hidden="true" />
              </div>
              <div>
                <p className="tnum text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {privacyMode ? (
                    "₹ ••••"
                  ) : (
                    <CountUp
                      value={simulation.summary.totalContributedMinor}
                      format={(val) => formatSignedCompactMinor(Math.round(val))}
                    />
                  )}
                </p>
                <p className="mt-1 text-xs text-foreground-muted">
                  {fmtCompact(simulation.summary.firstYearSavingsMinor)} in Year 1
                  {simulation.summary.savingsRateOfSalaryPct !== null
                    ? ` · ${simulation.summary.savingsRateOfSalaryPct.toFixed(0)}% of salary`
                    : ""}
                </p>
              </div>
            </SpotlightCard>

            {/* 2. Projected Corpus */}
            <SpotlightCard
              spotlightColor="var(--color-chart-2)"
              spotlightSize={300}
              className="flex flex-col justify-between gap-3 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
                  Projected Corpus
                </span>
                <TrendingUp className="h-4 w-4 text-income" aria-hidden="true" />
              </div>
              <div>
                <p className="tnum text-2xl font-bold tracking-tight text-income sm:text-3xl">
                  {privacyMode ? (
                    "₹ ••••"
                  ) : (
                    <CountUp
                      value={simulation.summary.finalCorpusNominalMinor}
                      format={(val) => formatSignedCompactMinor(Math.round(val))}
                    />
                  )}
                </p>
                <p className="mt-1 text-xs text-foreground-muted">
                  Today&apos;s purchasing power:{" "}
                  <strong className="tnum font-semibold text-foreground">
                    {fmtCompact(simulation.summary.finalCorpusRealMinor)}
                  </strong>
                </p>
                <p className="mt-0.5 text-2xs text-foreground-muted">
                  +{fmtCompact(simulation.summary.totalReturnsMinor)} compounded returns
                </p>
              </div>
            </SpotlightCard>

            {/* 3. Monthly Passive Income */}
            <SpotlightCard
              spotlightColor="var(--color-income)"
              spotlightSize={300}
              className="flex flex-col justify-between gap-3 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
                  Passive Income / Mo
                </span>
                <Coins className="h-4 w-4 text-income" aria-hidden="true" />
              </div>
              <div>
                <p className="tnum text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {privacyMode ? (
                    "₹ ••••"
                  ) : (
                    <CountUp
                      value={simulation.summary.monthlyPassiveIncomeRealMinor}
                      format={(val) => formatSignedCompactMinor(Math.round(val))}
                    />
                  )}
                </p>
                <p className="mt-1 text-xs text-foreground-muted">
                  In today&apos;s ₹ · Future ₹:{" "}
                  <strong className="tnum font-semibold text-foreground">
                    {fmtCompact(simulation.summary.monthlyPassiveIncomeNominalMinor)}/mo
                  </strong>
                </p>
                <p className="mt-0.5 text-2xs text-foreground-muted">
                  {fmtCompact(simulation.summary.annualPassiveIncomeRealMinor)}/yr at{" "}
                  {formatBpsPct(simulation.input.passiveYieldBps)} yield
                </p>
              </div>
            </SpotlightCard>

            {/* 4. Retirement Crossover */}
            <SpotlightCard
              spotlightColor="var(--color-accent)"
              spotlightSize={300}
              className="flex flex-col justify-between gap-3 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
                  Retirement Readiness
                </span>
                <Compass className="h-4 w-4 text-accent" aria-hidden="true" />
              </div>
              <div>
                <p
                  className={`tnum text-2xl font-bold tracking-tight sm:text-3xl ${
                    simulation.summary.canRetireWithinHorizon ? "text-income" : "text-foreground"
                  }`}
                >
                  {simulation.summary.yearsToFinancialIndependence === 0
                    ? "Ready now"
                    : simulation.summary.yearsToFinancialIndependence !== null
                      ? `Retire in ${simulation.summary.yearsToFinancialIndependence} yrs`
                      : `${simulation.summary.expenseCoveragePct.toFixed(0)}% covered`}
                </p>
                <p className="mt-1 text-xs text-foreground-muted">
                  Covers{" "}
                  <strong className="tnum font-semibold text-foreground">
                    {simulation.summary.expenseCoveragePct.toFixed(0)}%
                  </strong>{" "}
                  of {fmtCompact(simulation.input.targetMonthlyExpenseMinor)}/mo expense
                </p>
                {simulation.summary.costOfWaitingThreeYearsCorpusDiffMinor > 0 ? (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-2xs text-amber-400">
                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    3-yr delay costs{" "}
                    {fmtCompact(simulation.summary.costOfWaitingThreeYearsCorpusDiffMinor)}
                  </p>
                ) : null}
              </div>
            </SpotlightCard>
          </div>

          {/* Interactive Charts */}
          <RetirementCharts simulation={simulation} />

          {/* Lifestyle & Asset Unlocks: PC, Car, House, Custom Wishlist */}
          <LifestyleMilestonesPanel
            milestones={simulation.milestones}
            purchasingPowerSummary={simulation.purchasingPowerSummary}
            horizonYears={simulation.input.horizonYears}
            monthlySavingsMinor={simulation.input.monthlySavingsMinor}
            customMilestones={customMilestones}
            onAddCustomMilestone={handleAddCustomMilestone}
            onRemoveCustomMilestone={handleRemoveCustomMilestone}
          />

          {/* Salary Savings Rate Comparison Matrix */}
          {simulation.savingsRateMatrix.length > 0 ? (
            <SpotlightCard
              spotlightColor="var(--color-accent)"
              spotlightSize={420}
              className="p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Salary Savings Ladder
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
                    If you save a different % of your{" "}
                    {fmtCompact(simulation.input.netMonthlySalaryMinor)}/mo salary
                  </h2>
                  <p className="mt-0.5 text-xs text-foreground-muted">
                    Click any row to apply that monthly savings target across{" "}
                    {simulation.input.horizonYears} years.
                  </p>
                </div>
                <span className="font-mono text-2xs text-foreground-muted">
                  Target FI corpus (today&apos;s ₹):{" "}
                  <strong className="tnum text-foreground">
                    {fmtCompact(simulation.summary.requiredCorpusForExpenseRealMinor)}
                  </strong>
                </span>
              </div>

              <div className="mt-4 overflow-x-auto rounded-xl border border-line">
                <table className="w-full border-separate border-spacing-0 text-left text-xs">
                  <thead className="bg-surface-elevated/95">
                    <tr className="border-b border-line font-mono text-2xs tracking-wider text-foreground-muted uppercase">
                      <th scope="col" className="px-3.5 py-3 font-semibold">
                        Save %
                      </th>
                      <th scope="col" className="px-3.5 py-3 text-right font-semibold">
                        Monthly Savings
                      </th>
                      <th scope="col" className="px-3.5 py-3 text-right font-semibold">
                        Corpus (Today&apos;s ₹)
                      </th>
                      <th scope="col" className="px-3.5 py-3 text-right font-semibold">
                        Corpus (Future ₹)
                      </th>
                      <th scope="col" className="px-3.5 py-3 text-right font-semibold">
                        Passive / Mo (Today&apos;s ₹)
                      </th>
                      <th scope="col" className="px-3.5 py-3 text-right font-semibold">
                        Retire In
                      </th>
                      <th scope="col" className="px-3.5 py-3 text-right font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {simulation.savingsRateMatrix.map((row) => {
                      const isNearCurrent =
                        Math.abs(row.startingMonthlySavingsMinor - params.monthlySavingsMinor) <=
                        10_000;
                      return (
                        <tr
                          key={row.savingsRatePct}
                          className={`transition-colors hover:bg-surface-muted/45 ${
                            isNearCurrent ? "bg-accent-glow/40" : ""
                          }`}
                        >
                          <th scope="row" className="tnum px-3.5 py-3 font-bold text-foreground">
                            {row.savingsRatePct}%
                          </th>
                          <td className="tnum px-3.5 py-3 text-right font-medium text-foreground">
                            {fmtExact(row.startingMonthlySavingsMinor)}
                          </td>
                          <td className="tnum px-3.5 py-3 text-right font-semibold text-income">
                            {fmtCompact(row.finalCorpusRealMinor)}
                          </td>
                          <td className="tnum px-3.5 py-3 text-right text-foreground-muted">
                            {fmtCompact(row.finalCorpusNominalMinor)}
                          </td>
                          <td className="tnum px-3.5 py-3 text-right font-semibold text-foreground">
                            {fmtCompact(row.monthlyPassiveIncomeRealMinor)}/mo
                          </td>
                          <td className="tnum px-3.5 py-3 text-right">
                            {row.yearsToFinancialIndependence === 0 ? (
                              <span className="font-semibold text-income">Ready now</span>
                            ) : row.yearsToFinancialIndependence !== null ? (
                              <span className="font-semibold text-income">
                                {row.yearsToFinancialIndependence} yrs
                              </span>
                            ) : (
                              <span className="text-foreground-muted">
                                &gt; {simulation.input.horizonYears} yrs
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => applySavingsRatePct(row.savingsRatePct)}
                              className="rounded-full border border-line-strong bg-surface-elevated px-2.5 py-1 text-2xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent"
                            >
                              Apply {row.savingsRatePct}%
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SpotlightCard>
          ) : null}

          {/* Explicit Assumptions & Limitations */}
          <div className="rounded-2xl border border-line/70 bg-surface-muted/35 p-4 text-xs text-foreground-muted">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-foreground">
                  Model assumptions (Formula v{simulation.formulaVersion})
                </p>
                <ul className="list-disc space-y-0.5 pl-4">
                  {simulation.assumptions.limitations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="glass-card grid min-h-[220px] place-items-center rounded-3xl p-8 text-center">
          <div>
            <p className="text-base font-semibold text-foreground">
              Unable to run retirement simulation right now
            </p>
            <p className="mt-1 text-sm text-foreground-muted">
              Check your inputs or verify the API service is running.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
