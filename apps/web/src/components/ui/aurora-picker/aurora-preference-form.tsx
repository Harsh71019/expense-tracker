"use client";

import { useActionState, useState } from "react";
import type { ReactNode } from "react";

import { Aurora } from "../../bits/aurora";
import { parseColorInput } from "../../../lib/accent-color";
import { applyAuroraPreference, resetAuroraPreference } from "../../../lib/aurora-actions";
import {
  AURORA_PRESETS,
  AURORA_PRESET_OPTIONS,
  DEFAULT_AURORA_STOPS,
  INITIAL_AURORA_ACTION_STATE,
  auroraPreferenceKey,
  auroraStopsEqual,
  resolveAuroraStops
} from "../../../lib/aurora";
import type {
  AuroraPreference,
  AuroraPreset,
  AuroraPresetOption,
  AuroraStops
} from "../../../lib/aurora";
import { Button } from "../button";

type AuroraSelection = AuroraPreset | "custom";

type StopTuple = readonly [string, string, string];

const STOP_LABELS = ["Left glow", "Center wave", "Right glow"] as const;

function initialSelection(current: AuroraPreference): AuroraSelection {
  if (current.kind === "custom") {
    return "custom";
  }
  return current.kind === "preset" ? current.preset : AURORA_PRESETS.default;
}

function initialStops(current: AuroraPreference): StopTuple {
  const stops = resolveAuroraStops(current);
  return [stops[0], stops[1], stops[2]];
}

function presetStops(selection: AuroraPreset): AuroraStops {
  return (
    AURORA_PRESET_OPTIONS.find((option) => option.id === selection)?.stops ?? DEFAULT_AURORA_STOPS
  );
}

function parseCustomStops(
  inputs: StopTuple
): { valid: true; stops: AuroraStops } | { valid: false; message: string; invalidIndex: number } {
  const first = parseColorInput(inputs[0]);
  if (!first.success) {
    return { valid: false, message: `Left glow: ${first.message}`, invalidIndex: 0 };
  }
  const second = parseColorInput(inputs[1]);
  if (!second.success) {
    return { valid: false, message: `Center wave: ${second.message}`, invalidIndex: 1 };
  }
  const third = parseColorInput(inputs[2]);
  if (!third.success) {
    return { valid: false, message: `Right glow: ${third.message}`, invalidIndex: 2 };
  }
  return { valid: true, stops: [first.color, second.color, third.color] };
}

function selectedPreference(
  selection: AuroraSelection,
  customInputs: StopTuple
): AuroraPreference | null {
  if (selection === AURORA_PRESETS.default) {
    return { kind: "default" };
  }
  if (selection !== "custom") {
    return { kind: "preset", preset: selection };
  }

  const parsed = parseCustomStops(customInputs);
  if (!parsed.valid) {
    return null;
  }
  return auroraStopsEqual(parsed.stops, DEFAULT_AURORA_STOPS)
    ? { kind: "default" }
    : { kind: "custom", stops: parsed.stops };
}

export function AuroraPreferenceForm({
  current
}: Readonly<{ current: AuroraPreference }>): ReactNode {
  const [selection, setSelection] = useState<AuroraSelection>(initialSelection(current));
  const [customInputs, setCustomInputs] = useState<StopTuple>(initialStops(current));
  const [state, formAction, pending] = useActionState(
    applyAuroraPreference,
    INITIAL_AURORA_ACTION_STATE
  );

  const customParsed = parseCustomStops(customInputs);
  const previewStops: AuroraStops | null =
    selection === "custom"
      ? customParsed.valid
        ? customParsed.stops
        : null
      : presetStops(selection);

  const preference = selectedPreference(selection, customInputs);
  const selectionKey = preference === null ? null : auroraPreferenceKey(preference);
  const currentKey = auroraPreferenceKey(current);
  const activeKey =
    state.status === "success" && state.appliedKey !== null ? state.appliedKey : currentKey;
  const isApplied = selectionKey !== null && selectionKey === activeKey;
  const customIsInvalid = selection === "custom" && !customParsed.valid;
  const actionMessage =
    state.status === "error" || (state.status === "success" && state.appliedKey === selectionKey)
      ? state.message
      : "";
  const message = customIsInvalid ? customParsed.message : actionMessage;
  const isError = customIsInvalid || state.status === "error";
  const resetDisabled = activeKey === AURORA_PRESETS.default;

  function choosePreset(option: AuroraPresetOption): void {
    setSelection(option.id);
    setCustomInputs([option.stops[0], option.stops[1], option.stops[2]]);
  }

  function updateStop(index: 0 | 1 | 2, value: string): void {
    setSelection("custom");
    setCustomInputs((previous) => {
      if (index === 0) return [value, previous[1], previous[2]];
      if (index === 1) return [previous[0], value, previous[2]];
      return [previous[0], previous[1], value];
    });
  }

  function pickerHexFor(index: 0 | 1 | 2): string {
    const parsed = parseColorInput(customInputs[index]);
    if (parsed.success) {
      return parsed.color;
    }
    return DEFAULT_AURORA_STOPS[index];
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="auroraSelection" value={selection} />

      <fieldset>
        <legend className="sr-only">Aurora color presets</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {AURORA_PRESET_OPTIONS.map((option) => {
            const selected = selection === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => choosePreset(option)}
                className={`flex flex-col items-stretch gap-2 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                  selected
                    ? "border-accent bg-accent-glow text-foreground"
                    : "border-border bg-surface-elevated text-foreground-muted hover:border-accent/40 hover:text-foreground"
                }`}
              >
                <span
                  className="grid h-10 w-full place-items-center rounded-lg border border-white/10"
                  style={{
                    background: `linear-gradient(120deg, ${option.stops[0]}, ${option.stops[1]}, ${option.stops[2]})`,
                    forcedColorAdjust: "none"
                  }}
                  aria-hidden="true"
                >
                  {selected ? (
                    <span className="rounded-full bg-black/55 px-2 py-0.5 text-xs font-bold text-white">
                      ✓
                    </span>
                  ) : null}
                </span>
                <span className="flex items-center justify-between gap-1 text-2xs leading-tight font-semibold">
                  <span>{option.label}</span>
                  {selected ? <span className="sr-only">(Selected)</span> : null}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <section
        className={`rounded-xl border p-4 transition-colors ${
          selection === "custom"
            ? "border-accent bg-accent-glow/30"
            : "border-border bg-surface-elevated"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-foreground">Custom aurora stops</h3>
          {selection === "custom" ? (
            <span className="rounded-md border border-accent/30 bg-accent-glow px-2 py-0.5 font-mono text-2xs font-semibold tracking-wider text-accent uppercase">
              Custom
            </span>
          ) : null}
        </div>

        <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-3">
          {([0, 1, 2] as const).map((index) => {
            const label = STOP_LABELS[index];
            const inputId = `aurora-stop-${index}`;
            const fieldName = `auroraStop${index}`;
            const stopInvalid = customIsInvalid && customParsed.invalidIndex === index;
            return (
              <div key={inputId} className="min-w-0 space-y-1.5">
                <label
                  htmlFor={inputId}
                  className="block font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase"
                >
                  {label}
                </label>
                <div className="flex items-stretch gap-2">
                  <label className="shrink-0">
                    <span className="sr-only">{`Pick ${label} color`}</span>
                    <input
                      type="color"
                      aria-label={`Pick ${label} color`}
                      value={pickerHexFor(index)}
                      onChange={(event) => updateStop(index, event.target.value)}
                      className="h-11 w-12 cursor-pointer rounded-lg border border-border bg-surface-muted p-1"
                    />
                  </label>
                  <input
                    id={inputId}
                    name={fieldName}
                    value={customInputs[index]}
                    onFocus={() => setSelection("custom")}
                    onChange={(event) => updateStop(index, event.target.value)}
                    aria-describedby="aurora-custom-help aurora-status"
                    aria-invalid={stopInvalid}
                    placeholder={DEFAULT_AURORA_STOPS[index]}
                    autoComplete="off"
                    spellCheck={false}
                    className="h-11 w-full min-w-0 flex-1 rounded-lg border border-border bg-surface-muted px-3 font-mono text-base text-foreground transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:text-sm"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <p id="aurora-custom-help" className="mt-2.5 text-xs leading-relaxed text-foreground-muted">
          Accepts #rrggbb, rgb(0, 0, 0), or hsl(0, 0%, 0%) for each stop.
        </p>
      </section>

      <section aria-label="Aurora preview">
        <p className="mb-2 font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
          Live preview
        </p>
        {previewStops === null ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-elevated p-5 text-sm text-foreground-muted">
            Enter three valid colors to preview the aurora backdrop.
          </div>
        ) : (
          <div
            className="relative h-28 overflow-hidden rounded-xl border border-border bg-[#06070b]"
            style={{
              backgroundImage: `radial-gradient(circle at 20% 20%, ${previewStops[0]}66, transparent 60%), radial-gradient(circle at 50% 10%, ${previewStops[1]}66, transparent 60%), radial-gradient(circle at 80% 25%, ${previewStops[2]}66, transparent 60%)`,
              forcedColorAdjust: "none"
            }}
          >
            <Aurora
              colorStops={previewStops}
              amplitude={0.85}
              blend={0.6}
              speed={0.5}
              className="opacity-90"
            />
            <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-md bg-black/55 px-2 py-0.5 font-mono text-2xs font-semibold tracking-wider text-white/90 uppercase backdrop-blur-sm">
                Sky backdrop
              </span>
              <div className="flex items-center gap-1.5">
                {previewStops.map((stop, idx) => (
                  <span
                    key={`${idx}-${stop}`}
                    className="inline-flex items-center gap-1 rounded-md bg-black/55 px-2 py-0.5 font-mono text-2xs text-white/90 backdrop-blur-sm"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: stop }}
                      aria-hidden="true"
                    />
                    {stop}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
        <p
          id="aurora-status"
          aria-live="polite"
          className={`min-h-5 flex-1 text-xs ${isError ? "text-expense" : "text-foreground-muted"}`}
        >
          {message}
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            type="submit"
            formAction={resetAuroraPreference}
            variant="secondary"
            disabled={resetDisabled || pending}
          >
            Reset to default
          </Button>
          <Button type="submit" disabled={customIsInvalid || pending || isApplied}>
            {pending ? "Applying…" : isApplied ? "Applied" : "Apply aurora"}
          </Button>
        </div>
      </div>
    </form>
  );
}
