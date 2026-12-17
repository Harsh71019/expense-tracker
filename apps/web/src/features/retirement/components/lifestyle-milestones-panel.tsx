"use client";

import {
  formatSignedCompactMinor,
  parseMinor,
  type RetirementCustomMilestone,
  type RetirementMilestoneCategory,
  type RetirementMilestoneResult,
  type RetirementPurchasingPowerTier
} from "@treasury-ops/shared";
import { Car, CheckCircle2, Home, Monitor, Plane, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { usePrivacy } from "@/lib/privacy/privacy-context";

type FilterKind = "all" | "tech" | "vehicle" | "home" | "lifestyle_custom";

const FILTER_TABS: readonly { value: FilterKind; label: string }[] = [
  { value: "all", label: "All" },
  { value: "tech", label: "PC & Tech" },
  { value: "vehicle", label: "Cars & Bikes" },
  { value: "home", label: "Houses" },
  { value: "lifestyle_custom", label: "Trips & Custom" }
];

const CUSTOM_CATEGORIES: readonly { value: RetirementMilestoneCategory; label: string }[] = [
  { value: "tech", label: "PC / Tech" },
  { value: "vehicle", label: "Car / Bike" },
  { value: "home", label: "House" },
  { value: "lifestyle", label: "Lifestyle / Trip" },
  { value: "custom", label: "Custom" }
];

function formatCalendarMonth(month: string): string {
  const [yPart, mPart] = month.split("-");
  const date = new Date(Date.UTC(Number(yPart), Number(mPart) - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(date);
}

function formatDurationMonths(months: number): string {
  if (months < 12) return `${months} ${months === 1 ? "mo" : "mos"}`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem === 0 ? `${years}y` : `${years}y ${rem}m`;
}

function categoryIcon(category: RetirementMilestoneCategory): ReactNode {
  switch (category) {
    case "tech":
      return <Monitor className="h-4 w-4 text-accent" aria-hidden="true" />;
    case "vehicle":
      return <Car className="h-4 w-4 text-sky-400" aria-hidden="true" />;
    case "home":
      return <Home className="h-4 w-4 text-income" aria-hidden="true" />;
    case "lifestyle":
      return <Plane className="h-4 w-4 text-amber-400" aria-hidden="true" />;
    case "custom":
      return <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />;
  }
}

function tierCategoryTitle(category: RetirementPurchasingPowerTier["category"]): string {
  switch (category) {
    case "tech":
      return "PC & Tech";
    case "vehicle":
      return "Car / Bike";
    case "home":
      return "House";
  }
}

export type LifestyleMilestonesPanelProps = Readonly<{
  milestones: readonly RetirementMilestoneResult[];
  purchasingPowerSummary: readonly RetirementPurchasingPowerTier[];
  horizonYears: number;
  monthlySavingsMinor: number;
  customMilestones: readonly RetirementCustomMilestone[];
  onAddCustomMilestone: (item: RetirementCustomMilestone) => void;
  onRemoveCustomMilestone: (id: string) => void;
}>;

export function LifestyleMilestonesPanel({
  milestones,
  purchasingPowerSummary,
  horizonYears,
  monthlySavingsMinor,
  customMilestones,
  onAddCustomMilestone,
  onRemoveCustomMilestone
}: LifestyleMilestonesPanelProps): ReactNode {
  const { privacyMode } = usePrivacy();
  const [filter, setFilter] = useState<FilterKind>("all");
  const [itemName, setItemName] = useState("");
  const [itemCategory, setItemCategory] = useState<RetirementMilestoneCategory>("tech");
  const [itemPrice, setItemPrice] = useState("250000");
  const [formError, setFormError] = useState<string | null>(null);

  const fmtCompact = (minor: number): string =>
    privacyMode ? "₹ ••••" : formatSignedCompactMinor(minor);

  const visibleMilestones = milestones.filter((item) => {
    if (filter === "all") return true;
    if (filter === "lifestyle_custom") {
      return item.category === "lifestyle" || item.category === "custom" || item.isCustom;
    }
    return item.category === filter;
  });

  function handleAdd(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = itemName.trim();
    if (trimmed.length === 0) {
      setFormError("Enter a name (e.g. RTX 5080 Gaming PC).");
      return;
    }
    if (customMilestones.length >= 10) {
      setFormError("You can track up to 10 custom wishlist items.");
      return;
    }
    try {
      const priceMinor = parseMinor(itemPrice);
      if (priceMinor <= 0) {
        setFormError("Price must be greater than ₹0.");
        return;
      }
      onAddCustomMilestone({
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: trimmed,
        category: itemCategory,
        priceMinor
      });
      setItemName("");
      setFormError(null);
    } catch {
      setFormError("Enter a valid INR price (e.g. 250000 or 2,50,000).");
    }
  }

  return (
    <SpotlightCard spotlightColor="var(--color-chart-2)" spotlightSize={440} className="p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Real-World Purchasing Power
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            What car, house, or PC you can buy if you save {fmtCompact(monthlySavingsMinor)}/mo
          </h2>
          <p className="mt-0.5 text-xs text-foreground-muted">
            Inflation-adjusted unlock dates show when your compounded savings can buy each goal
            outright without breaking your plan.
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label="Filter milestone category"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilter(tab.value)}
                aria-pressed={active}
                className={`rounded-full px-3 py-1 text-2xs font-semibold transition-colors ${
                  active
                    ? "bg-accent text-accent-foreground"
                    : "border border-line bg-surface-muted/40 text-foreground-muted hover:border-line-strong hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Column "What tier can I afford?" Summary */}
      {purchasingPowerSummary.length > 0 ? (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {purchasingPowerSummary.map((tier) => (
            <div
              key={tier.category}
              className="flex flex-col gap-2 rounded-2xl border border-line/70 bg-surface-muted/35 p-4"
            >
              <div className="flex items-center gap-2">
                {categoryIcon(tier.category)}
                <span className="font-mono text-2xs font-bold tracking-wider text-foreground uppercase">
                  {tierCategoryTitle(tier.category)}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                <div>
                  <dt className="text-2xs text-foreground-muted">Right now</dt>
                  <dd className="truncate font-medium text-foreground">
                    {tier.bestNow ?? "Keep saving"}
                  </dd>
                </div>
                <div>
                  <dt className="text-2xs text-foreground-muted">In 3 years</dt>
                  <dd className="truncate font-medium text-foreground">
                    {tier.bestInThreeYears ?? "Building"}
                  </dd>
                </div>
                <div>
                  <dt className="text-2xs text-foreground-muted">In 5 years</dt>
                  <dd className="truncate font-medium text-income">
                    {tier.bestInFiveYears ?? "Building"}
                  </dd>
                </div>
                <div>
                  <dt className="text-2xs text-foreground-muted">By Year {horizonYears}</dt>
                  <dd className="truncate font-semibold text-income">
                    {tier.bestAtHorizon ?? "Beyond horizon"}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      ) : null}

      {/* Custom Wishlist Item Form */}
      <form
        onSubmit={handleAdd}
        className="mt-4 flex flex-col gap-2.5 rounded-2xl border border-line/70 bg-surface-elevated/50 p-3.5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="wishlist-item-name"
            className="block font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase"
          >
            Add something you want (PC, Car, House, Trip)
          </label>
          <input
            id="wishlist-item-name"
            type="text"
            value={itemName}
            onChange={(event) => setItemName(event.target.value)}
            placeholder="e.g. RTX 5080 Gaming PC"
            maxLength={80}
            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-base font-medium text-foreground placeholder:text-foreground-muted/50 focus:border-accent focus:outline-none sm:text-xs"
          />
        </div>

        <div className="sm:w-36">
          <label
            htmlFor="wishlist-item-category"
            className="block font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase"
          >
            Category
          </label>
          <select
            id="wishlist-item-category"
            value={itemCategory}
            onChange={(event) => {
              const found = CUSTOM_CATEGORIES.find((opt) => opt.value === event.target.value);
              if (found !== undefined) setItemCategory(found.value);
            }}
            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-base font-medium text-foreground focus:border-accent focus:outline-none sm:text-xs"
          >
            {CUSTOM_CATEGORIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:w-40">
          <label
            htmlFor="wishlist-item-price"
            className="block font-mono text-2xs font-semibold tracking-wider text-foreground-muted uppercase"
          >
            Today&apos;s Price (₹)
          </label>
          <input
            id="wishlist-item-price"
            type="text"
            inputMode="decimal"
            value={itemPrice}
            onChange={(event) => setItemPrice(event.target.value)}
            placeholder="250000"
            className="tnum mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-base font-semibold text-foreground focus:border-accent focus:outline-none sm:text-xs"
          />
        </div>

        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add goal
        </button>
      </form>
      {formError !== null ? (
        <p role="alert" className="mt-1.5 font-mono text-2xs text-expense">
          {formError}
        </p>
      ) : null}

      {/* Milestone Unlock Cards Grid */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleMilestones.map((item) => {
          const progressWidth = Math.min(100, Math.max(0, item.progressNowPct));
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-2.5 rounded-2xl border border-line/70 bg-surface-muted/30 p-3.5 transition-colors hover:border-line-strong"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line bg-surface-elevated">
                    {categoryIcon(item.category)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{item.name}</p>
                    <p className="tnum font-mono text-2xs text-foreground-muted">
                      {fmtCompact(item.priceMinor)} today
                    </p>
                  </div>
                </div>

                {item.isCustom ? (
                  <button
                    type="button"
                    onClick={() => onRemoveCustomMilestone(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="rounded-lg p-1 text-foreground-muted transition-colors hover:bg-surface-elevated hover:text-expense"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.unlockedNow ? "bg-income" : "bg-accent"
                    }`}
                    style={{ width: `${progressWidth}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-2xs">
                  <span className="tnum font-mono text-foreground-muted">
                    {item.progressNowPct.toFixed(0)}% saved now
                  </span>
                  {item.unlockedNow ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-income">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Affordable now
                    </span>
                  ) : item.unlockMonths !== null && item.unlockCalendarMonth !== null ? (
                    <span className="tnum font-mono font-semibold text-accent">
                      By {formatCalendarMonth(item.unlockCalendarMonth)} ·{" "}
                      {formatDurationMonths(item.unlockMonths)}
                    </span>
                  ) : (
                    <span className="font-mono text-foreground-muted">
                      &gt; {horizonYears}y horizon
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </SpotlightCard>
  );
}
