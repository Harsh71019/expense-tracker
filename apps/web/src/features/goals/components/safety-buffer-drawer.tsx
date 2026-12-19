"use client";

import {
  formatMinor,
  type Goal,
  type SafetyBufferMode,
  type SafetyBufferState
} from "@treasury-ops/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { DialogSurface } from "@/components/ui/dialog";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import { toast } from "@/lib/toast";

import { useSaveSafetyBuffer } from "../hooks/use-goals";

type SafetyBufferDrawerProps = Readonly<{
  open: boolean;
  onClose: () => void;
  state: SafetyBufferState | null;
  activeGoals: readonly Goal[];
}>;

function defaultAmountMinor(state: SafetyBufferState | null): number {
  return state?.preference?.amountMinor ?? 5_000_000;
}

export function SafetyBufferDrawer({
  open,
  onClose,
  state,
  activeGoals
}: SafetyBufferDrawerProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const router = useRouter();
  const fmt = (minor: number): string => (privacyMode ? "₹ ••••••" : formatMinor(minor));
  const saveSafetyBuffer = useSaveSafetyBuffer();
  const [mode, setMode] = useState<SafetyBufferMode>("essential_months");
  const [amountMinor, setAmountMinor] = useState(0);
  const [months, setMonths] = useState(3);
  const [emergencyFundGoalId, setEmergencyFundGoalId] = useState("");
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!open) return;
    setMode(state?.preference?.mode ?? "essential_months");
    setAmountMinor(defaultAmountMinor(state));
    setMonths(state?.preference?.months ?? 3);
    setEmergencyFundGoalId(state?.preference?.emergencyFundGoalId ?? activeGoals[0]?.id ?? "");
    setError(undefined);
  }, [activeGoals, open, state]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(undefined);

    if (mode === "fixed_amount" && amountMinor <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }
    if (mode === "emergency_fund_goal" && emergencyFundGoalId === "") {
      setError("Please select an emergency fund goal.");
      return;
    }

    const payload =
      mode === "fixed_amount"
        ? { mode, amountMinor }
        : mode === "essential_months"
          ? { mode, months }
          : { mode, emergencyFundGoalId };

    try {
      await saveSafetyBuffer.mutateAsync(payload);
      toast.success("Safety buffer preferences saved");
      router.refresh();
      onClose();
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : "Failed to save safety buffer preference."
      );
    }
  }

  return (
    <DialogSurface
      labelledBy="safety-buffer-title"
      onClose={onClose}
      variant="drawer"
      panelClassName="max-w-lg"
    >
      <div className="flex items-center justify-between border-b border-line pb-4">
        <div>
          <p className="font-mono text-2xs font-bold tracking-[0.2em] text-accent uppercase">
            Reserve cushion
          </p>
          <h2 id="safety-buffer-title" className="mt-1 text-lg font-bold text-foreground">
            Safety Buffer Settings
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            Configure your reserve cushion before cash is allocated to goals
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface-muted/60 text-foreground-muted transition-colors hover:text-foreground"
        >
          ✕
        </button>
      </div>

      {state ? (
        <div className="my-4 space-y-1.5 rounded-2xl border border-line bg-surface-muted/45 p-4 text-xs text-foreground-muted">
          <div className="flex justify-between">
            <span>Current Liquid Reserve:</span>
            <span className="tnum font-mono font-semibold text-foreground">
              {fmt(state.liquidBalanceMinor)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Target Safety Cushion:</span>
            <span className="tnum font-mono font-semibold text-foreground">
              {fmt(state.targetMinor)}
            </span>
          </div>
          {state.bufferGapMinor > 0 ? (
            <div className="flex justify-between font-medium text-warning">
              <span>Reserve Shortfall (to replenish first):</span>
              <span className="tnum font-mono">{fmt(state.bufferGapMinor)}</span>
            </div>
          ) : (
            <div className="flex justify-between font-medium text-income">
              <span>Buffer Surplus (fully funded):</span>
              <span className="tnum font-mono">
                {privacyMode ? "₹ ••••••" : `+${formatMinor(state.bufferSurplusMinor)}`}
              </span>
            </div>
          )}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <p className="mb-1.5 block font-mono text-2xs font-bold tracking-wider text-foreground-muted uppercase">
            Cushion Method
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setMode("essential_months")}
              className={`rounded-xl border px-3 py-2 text-center text-xs font-medium transition-colors ${
                mode === "essential_months"
                  ? "border-accent bg-accent-glow font-semibold text-accent"
                  : "border-line bg-surface-muted/45 text-foreground hover:bg-surface-muted"
              }`}
            >
              Expense Months
            </button>
            <button
              type="button"
              onClick={() => setMode("fixed_amount")}
              className={`rounded-xl border px-3 py-2 text-center text-xs font-medium transition-colors ${
                mode === "fixed_amount"
                  ? "border-accent bg-accent-glow font-semibold text-accent"
                  : "border-line bg-surface-muted/45 text-foreground hover:bg-surface-muted"
              }`}
            >
              Fixed Amount
            </button>
            <button
              type="button"
              onClick={() => setMode("emergency_fund_goal")}
              className={`rounded-xl border px-3 py-2 text-center text-xs font-medium transition-colors ${
                mode === "emergency_fund_goal"
                  ? "border-accent bg-accent-glow font-semibold text-accent"
                  : "border-line bg-surface-muted/45 text-foreground hover:bg-surface-muted"
              }`}
            >
              Linked Goal
            </button>
          </div>
        </div>

        {mode === "essential_months" ? (
          <div>
            <label
              htmlFor="buffer-months"
              className="mb-1 block font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase"
            >
              Number of Essential Expense Months
            </label>
            <select
              id="buffer-months"
              value={months}
              onChange={(event) => setMonths(Number(event.target.value))}
              className="w-full rounded-xl border border-line-strong bg-surface-muted/60 px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none sm:text-sm"
            >
              {[1, 2, 3, 4, 5, 6, 9, 12].map((monthCount) => (
                <option key={monthCount} value={monthCount}>
                  {monthCount} {monthCount === 1 ? "month" : "months"} of essential outflows
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-2xs text-foreground-muted">
              Multiplies monthly recurring commitments and credit card bills.
            </p>
          </div>
        ) : null}

        {mode === "fixed_amount" ? (
          <AmountInput
            id="buffer-amount"
            label="Fixed Liquid Cushion"
            value={amountMinor}
            onChange={setAmountMinor}
            maskInPrivacyMode
            {...(error === undefined ? {} : { error })}
          />
        ) : null}

        {mode === "emergency_fund_goal" ? (
          <div>
            <label
              htmlFor="buffer-goal"
              className="mb-1 block font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase"
            >
              Select Linked Emergency Goal
            </label>
            {activeGoals.length === 0 ? (
              <p className="text-xs text-warning">No active goals available to link.</p>
            ) : (
              <select
                id="buffer-goal"
                value={emergencyFundGoalId}
                onChange={(event) => setEmergencyFundGoalId(event.target.value)}
                className="w-full rounded-xl border border-line-strong bg-surface-muted/60 px-3 py-2.5 text-base text-foreground focus:border-accent focus:outline-none sm:text-sm"
              >
                {activeGoals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.name} ({fmt(goal.targetMinor)})
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : null}

        {error && mode !== "fixed_amount" ? (
          <p className="text-xs font-medium text-expense">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saveSafetyBuffer.isPending}>
            {saveSafetyBuffer.isPending ? "Saving..." : "Save Preferences"}
          </Button>
        </div>
      </form>
    </DialogSurface>
  );
}
