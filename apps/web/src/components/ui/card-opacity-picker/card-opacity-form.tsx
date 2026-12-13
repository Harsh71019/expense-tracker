"use client";

import { useActionState, useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import {
  CARD_OPACITY_PRESETS,
  CARD_OPACITY_STEP,
  DEFAULT_PREVIEW_CARD_OPACITY,
  INITIAL_CARD_OPACITY_ACTION_STATE,
  MAX_CARD_OPACITY,
  MIN_CARD_OPACITY,
  cardOpacityPreferenceKey
} from "../../../lib/card-opacity";
import type { CardOpacityPreference } from "../../../lib/card-opacity";
import {
  applyCardOpacityPreference,
  resetCardOpacityPreference
} from "../../../lib/card-opacity-actions";
import { Button } from "../button";

interface SliderStyle extends CSSProperties {
  "--control-value": number;
  "--attr-min": number;
  "--attr-max": number;
}

function initialValue(current: CardOpacityPreference): number {
  return current.kind === "custom" ? current.value : DEFAULT_PREVIEW_CARD_OPACITY;
}

function applyRootCardOpacity(preference: CardOpacityPreference): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (preference.kind === "default") {
    root.removeAttribute("data-card-opacity");
    root.style.removeProperty("--card-opacity");
    return;
  }
  root.setAttribute("data-card-opacity", "custom");
  root.style.setProperty("--card-opacity", `${preference.value}%`);
}

export function CardOpacityForm({
  current
}: Readonly<{ current: CardOpacityPreference }>): ReactNode {
  const [value, setValue] = useState<number>(initialValue(current));
  const [hasInteracted, setHasInteracted] = useState<boolean>(current.kind === "custom");
  const [state, formAction, pending] = useActionState(
    applyCardOpacityPreference,
    INITIAL_CARD_OPACITY_ACTION_STATE
  );

  const selectionKey = hasInteracted ? String(value) : "default";
  const currentKey = cardOpacityPreferenceKey(current);
  const activeKey =
    state.status === "success" && state.appliedKey !== null ? state.appliedKey : currentKey;
  const isApplied = selectionKey === activeKey;
  const resetDisabled = activeKey === "default";
  const actionMessage =
    state.status === "error" || (state.status === "success" && state.appliedKey === selectionKey)
      ? state.message
      : "";
  const isError = state.status === "error";

  useEffect(() => {
    if (!hasInteracted) return undefined;
    applyRootCardOpacity({ kind: "custom", value });
    return () => {
      if (activeKey === "default") {
        applyRootCardOpacity({ kind: "default" });
      } else {
        const persisted = Number.parseInt(activeKey, 10);
        if (Number.isFinite(persisted)) {
          applyRootCardOpacity({ kind: "custom", value: persisted });
        }
      }
    };
  }, [hasInteracted, value, activeKey]);

  function handleSelectValue(nextValue: number): void {
    setHasInteracted(true);
    setValue(nextValue);
  }

  const sliderStyle: SliderStyle = {
    "--control-value": value,
    "--attr-min": MIN_CARD_OPACITY,
    "--attr-max": MAX_CARD_OPACITY
  };

  const transparencyPct = 100 - value;

  return (
    <form action={formAction} className="space-y-5">
      <fieldset>
        <legend className="sr-only">Card transparency presets</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {CARD_OPACITY_PRESETS.map((preset) => {
            const selected = hasInteracted && value === preset.value;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={selected}
                onClick={() => handleSelectValue(preset.value)}
                className={`flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                  selected
                    ? "border-accent bg-accent-glow text-foreground"
                    : "border-border bg-surface-elevated text-foreground-muted hover:border-accent/40 hover:text-foreground"
                }`}
              >
                <span className="flex w-full items-center justify-between gap-1 text-xs font-semibold">
                  <span>{preset.label}</span>
                  {selected ? <span aria-hidden="true">✓</span> : null}
                </span>
                <span className="font-mono text-2xs text-foreground-muted">
                  {preset.value}% opaque
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="rounded-xl border border-border bg-surface-elevated p-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="card-opacity-slider" className="text-sm font-semibold text-foreground">
            Surface opacity
          </label>
          <span className="rounded-md border border-border bg-surface-muted px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground">
            {value}% opaque · {transparencyPct}% glass
          </span>
        </div>

        <div className="mt-2">
          <input
            id="card-opacity-slider"
            name="cardOpacity"
            type="range"
            min={MIN_CARD_OPACITY}
            max={MAX_CARD_OPACITY}
            step={CARD_OPACITY_STEP}
            value={value}
            aria-valuetext={`${value}% opaque`}
            onChange={(event) => handleSelectValue(Number(event.target.value))}
            style={sliderStyle}
            className="range-slider"
          />
        </div>

        <div className="flex items-center justify-between font-mono text-2xs text-foreground-muted">
          <span>More transparent ({MIN_CARD_OPACITY}%)</span>
          <span>Solid ({MAX_CARD_OPACITY}%)</span>
        </div>
      </div>

      <section aria-label="Card transparency preview">
        <p className="mb-2 font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
          Glass preview
        </p>
        <div
          className="relative overflow-hidden rounded-xl border border-border p-4"
          style={{
            backgroundImage: "linear-gradient(120deg, #2b4cff 0%, #13d1a0 52%, #7b4dff 100%)",
            forcedColorAdjust: "none"
          }}
        >
          <div
            className="rounded-2xl border border-line p-4 shadow-panel backdrop-blur-md"
            style={{
              backgroundColor: `color-mix(in srgb, var(--panel-base) ${value}%, transparent)`
            }}
          >
            <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-foreground-muted uppercase">
              Monthly balance
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-foreground">₹1,42,850</p>
            <p className="mt-1 text-xs text-foreground-muted">
              Live page cards update as you adjust the slider.
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
        <p
          id="card-opacity-status"
          aria-live="polite"
          className={`min-h-5 flex-1 text-xs ${isError ? "text-expense" : "text-foreground-muted"}`}
        >
          {actionMessage}
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            type="submit"
            formAction={resetCardOpacityPreference}
            variant="secondary"
            disabled={resetDisabled || pending}
          >
            Reset to default
          </Button>
          <Button type="submit" disabled={pending || isApplied}>
            {pending ? "Applying…" : isApplied ? "Applied" : "Apply transparency"}
          </Button>
        </div>
      </div>
    </form>
  );
}
