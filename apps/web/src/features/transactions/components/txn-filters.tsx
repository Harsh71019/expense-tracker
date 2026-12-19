"use client";

import {
  formatMinor,
  TransactionSortSchema,
  type ListTransactionsQuery
} from "@treasury-ops/shared";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

import { DatePicker, Select } from "@/components/ui";
import { useAccounts } from "@/features/accounts";
import { useCategories } from "@/features/categories";

import {
  endOfISTDay,
  isSameISTDay,
  minorToRupeesInput,
  parseRupeesToMinor,
  serializeTransactionFilters,
  startOfISTDay,
  toISTDateInputValue
} from "../model/filters";

const SEARCH_DEBOUNCE_MS = 400;
const UNCATEGORIZED_FILTER_VALUE = "__uncategorized__";

type DateFilterMode = "single" | "range";
type AmountFilterMode = "exact" | "range";

export function TxnFilters({ filters }: Readonly<{ filters: ListTransactionsQuery }>): ReactNode {
  const router = useRouter();
  const accounts = useAccounts();
  const categories = useCategories();
  const [query, setQuery] = useState(filters.q ?? "");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [exactAmount, setExactAmount] = useState(() => minorToRupeesInput(filters.amountMinor));
  const [minAmount, setMinAmount] = useState(() => minorToRupeesInput(filters.minAmountMinor));
  const [maxAmount, setMaxAmount] = useState(() => minorToRupeesInput(filters.maxAmountMinor));

  const isSingleDateFilter =
    filters.from !== undefined &&
    filters.to !== undefined &&
    isSameISTDay(filters.from, filters.to);

  const [dateMode, setDateMode] = useState<DateFilterMode>(
    filters.from !== undefined && filters.to !== undefined && !isSingleDateFilter
      ? "range"
      : "single"
  );

  const [amountMode, setAmountMode] = useState<AmountFilterMode>(
    filters.minAmountMinor !== undefined || filters.maxAmountMinor !== undefined ? "range" : "exact"
  );

  // Sync dateMode if filters change externally (e.g. URL navigation or preset)
  useEffect(() => {
    if (filters.from !== undefined && filters.to !== undefined) {
      setDateMode(isSameISTDay(filters.from, filters.to) ? "single" : "range");
    }
  }, [filters.from, filters.to]);

  // Sync amountMode and local input states if filters change externally
  useEffect(() => {
    if (filters.minAmountMinor !== undefined || filters.maxAmountMinor !== undefined) {
      setAmountMode("range");
    } else if (filters.amountMinor !== undefined) {
      setAmountMode("exact");
    }
    setExactAmount(minorToRupeesInput(filters.amountMinor));
    setMinAmount(minorToRupeesInput(filters.minAmountMinor));
    setMaxAmount(minorToRupeesInput(filters.maxAmountMinor));
  }, [filters.amountMinor, filters.minAmountMinor, filters.maxAmountMinor]);

  // Re-syncs from the URL when it changes out from under us (e.g. Clear, back button) —
  // deliberately excludes `query` itself so this doesn't fight the debounce below.
  useEffect(() => {
    setQuery(filters.q ?? "");
  }, [filters.q]);

  function navigate(overrides: Partial<ListTransactionsQuery>): void {
    const next = serializeTransactionFilters({ ...filters, ...overrides, cursor: undefined });
    router.push(next === "" ? "/transactions" : `/transactions?${next}`);
  }

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === (filters.q ?? "")) return;
    const timeout = setTimeout(() => {
      const next = serializeTransactionFilters({
        ...filters,
        q: trimmed === "" ? undefined : trimmed,
        cursor: undefined
      });
      router.push(next === "" ? "/transactions" : `/transactions?${next}`);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [filters, query, router]);

  const hasDateFilter = filters.from !== undefined || filters.to !== undefined;
  const hasAmountFilter =
    filters.amountMinor !== undefined ||
    filters.minAmountMinor !== undefined ||
    filters.maxAmountMinor !== undefined;
  const hasSortFilter = filters.sort !== undefined && filters.sort !== "date_desc";

  const activeFilterCount = [
    filters.q,
    filters.accountId,
    filters.categoryId,
    filters.uncategorized,
    hasDateFilter ? true : undefined,
    hasAmountFilter ? true : undefined,
    hasSortFilter ? true : undefined
  ].filter((value) => value !== undefined).length;

  const isFiltered = activeFilterCount > 0;

  const clear = useCallback((): void => {
    setQuery("");
    setExactAmount("");
    setMinAmount("");
    setMaxAmount("");
    setFiltersOpen(false);
    router.push("/transactions");
  }, [router]);

  // Keyboard shortcut: Press Escape to clear active filters when not in a modal or input
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape" && isFiltered && !event.defaultPrevented) {
        const activeTag = document.activeElement?.tagName.toLowerCase();
        const activeDialog = document.activeElement?.closest('[role="dialog"], [role="menu"]');
        if (
          activeTag === "input" ||
          activeTag === "select" ||
          activeTag === "textarea" ||
          activeDialog !== null
        ) {
          return;
        }
        clear();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFiltered, clear]);

  const accountOptions = [
    { value: "", label: "All accounts" },
    ...(filters.accountId !== undefined &&
    !(accounts.data ?? []).some((account) => account.id === filters.accountId)
      ? [{ value: filters.accountId, label: "Archived or unavailable" }]
      : []),
    ...(accounts.data ?? []).map((account) => ({
      value: account.id,
      label: account.name
    }))
  ];

  const categoryOptions = [
    { value: "", label: "All categories" },
    { value: UNCATEGORIZED_FILTER_VALUE, label: "Uncategorized" },
    ...(filters.categoryId !== undefined &&
    !(categories.data ?? []).some((category) => category.id === filters.categoryId)
      ? [{ value: filters.categoryId, label: "Archived or unavailable" }]
      : []),
    ...(categories.data ?? []).map((category) => ({
      value: category.id,
      label: category.name
    }))
  ];

  const sortOptions = [
    { value: "date_desc", label: "Date: Newest first" },
    { value: "date_asc", label: "Date: Oldest first" },
    { value: "amount_desc", label: "Amount: High to low" },
    { value: "amount_asc", label: "Amount: Low to high" }
  ];

  function handleCategoryFilterChange(value: string): void {
    navigate({
      categoryId: value === "" || value === UNCATEGORIZED_FILTER_VALUE ? undefined : value,
      includeSubcategories: undefined,
      uncategorized: value === UNCATEGORIZED_FILTER_VALUE ? true : undefined
    });
  }

  function handleExactDateChange(val: string): void {
    if (val === "") {
      navigate({ from: undefined, to: undefined });
    } else {
      navigate({ from: startOfISTDay(val), to: endOfISTDay(val) });
    }
  }

  function handleExactAmountChange(val: string): void {
    setExactAmount(val);
    const parsed = parseRupeesToMinor(val);
    if (val === "" || parsed !== undefined) {
      navigate({ amountMinor: parsed, minAmountMinor: undefined, maxAmountMinor: undefined });
    }
  }

  function handleMinAmountChange(val: string): void {
    setMinAmount(val);
    const parsed = parseRupeesToMinor(val);
    if (val === "" || parsed !== undefined) {
      navigate({ minAmountMinor: parsed, amountMinor: undefined });
    }
  }

  function handleMaxAmountChange(val: string): void {
    setMaxAmount(val);
    const parsed = parseRupeesToMinor(val);
    if (val === "" || parsed !== undefined) {
      navigate({ maxAmountMinor: parsed, amountMinor: undefined });
    }
  }

  function applyPreset(
    preset: "today" | "yesterday" | "this-month" | "30-days" | "this-year"
  ): void {
    const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
      new Date()
    );

    if (preset === "today") {
      navigate({ from: startOfISTDay(todayStr), to: endOfISTDay(todayStr) });
      return;
    }

    if (preset === "yesterday") {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const yesterdayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
        yesterday
      );
      navigate({ from: startOfISTDay(yesterdayStr), to: endOfISTDay(yesterdayStr) });
      return;
    }

    const [yStr, mStr] = todayStr.split("-");
    const year = yStr ?? "2026";
    const month = mStr ?? "01";

    let fromDate: Date | undefined;
    if (preset === "this-month") {
      fromDate = startOfISTDay(`${year}-${month}-01`);
    } else if (preset === "30-days") {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const thirtyDaysAgoStr = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata"
      }).format(thirtyDaysAgo);
      fromDate = startOfISTDay(thirtyDaysAgoStr);
    } else {
      fromDate = startOfISTDay(`${year}-01-01`);
    }

    navigate({ from: fromDate, to: endOfISTDay(todayStr) });
  }

  function applyAmountPreset(preset: "under-500" | "500-2000" | "2000-10000" | "over-10000"): void {
    if (preset === "under-500") {
      navigate({ amountMinor: undefined, minAmountMinor: undefined, maxAmountMinor: 50_000 });
      return;
    }
    if (preset === "500-2000") {
      navigate({ amountMinor: undefined, minAmountMinor: 50_000, maxAmountMinor: 200_000 });
      return;
    }
    if (preset === "2000-10000") {
      navigate({ amountMinor: undefined, minAmountMinor: 200_000, maxAmountMinor: 1_000_000 });
      return;
    }
    navigate({ amountMinor: undefined, minAmountMinor: 1_000_000, maxAmountMinor: undefined });
  }

  const dateBadgeLabel = (() => {
    if (filters.from === undefined && filters.to === undefined) return null;
    const fromStr = toISTDateInputValue(filters.from);
    const toStr = toISTDateInputValue(filters.to);

    if (fromStr !== "" && toStr !== "" && fromStr === toStr) {
      return `Date: ${fromStr}`;
    }
    if (fromStr !== "" && toStr !== "") {
      return `Date: ${fromStr} → ${toStr}`;
    }
    if (fromStr !== "") {
      return `Date: From ${fromStr}`;
    }
    return `Date: Up to ${toStr}`;
  })();

  const amountBadgeLabel = (() => {
    if (
      filters.amountMinor === undefined &&
      filters.minAmountMinor === undefined &&
      filters.maxAmountMinor === undefined
    ) {
      return null;
    }
    if (filters.amountMinor !== undefined) {
      return `Amount: ${formatMinor(filters.amountMinor)}`;
    }
    if (filters.minAmountMinor !== undefined && filters.maxAmountMinor !== undefined) {
      return `Amount: ${formatMinor(filters.minAmountMinor)} → ${formatMinor(filters.maxAmountMinor)}`;
    }
    if (filters.minAmountMinor !== undefined) {
      return `Amount: ≥ ${formatMinor(filters.minAmountMinor)}`;
    }
    if (filters.maxAmountMinor !== undefined) {
      return `Amount: ≤ ${formatMinor(filters.maxAmountMinor)}`;
    }
    return null;
  })();

  const sortBadgeLabel = (() => {
    if (filters.sort === undefined || filters.sort === "date_desc") return null;
    if (filters.sort === "date_asc") return "Sort: Date (Oldest)";
    if (filters.sort === "amount_desc") return "Sort: Amount (High → Low)";
    if (filters.sort === "amount_asc") return "Sort: Amount (Low → High)";
    return null;
  })();

  return (
    <div
      className={`glass-card relative z-10 mb-5 flex flex-col gap-3 rounded-3xl p-4 transition-all duration-200 ${
        isFiltered ? "border-accent/40" : ""
      }`}
    >
      {/* Primary Row: Search Bar + Account/Category/Sort Selects */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 rounded-xl border border-line bg-surface-muted/45 px-3.5 transition-colors focus-within:border-accent/60 focus-within:bg-surface-muted focus-within:ring-2 focus-within:ring-accent/20 sm:min-w-64 sm:basis-auto">
          <span className="text-foreground-muted/70 text-sm font-semibold" aria-hidden="true">
            ⌕
          </span>
          <input
            value={query}
            name="transactionSearch"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search description…"
            aria-label="Search description"
            className="min-h-10 w-full bg-transparent py-2 text-base text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
          />
          {query !== "" && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search input"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs text-foreground-muted hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              ✕
            </button>
          )}
        </div>

        {/* Mobile Accordion Toggle */}
        <button
          type="button"
          aria-controls="transaction-filter-controls"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((isOpen) => !isOpen)}
          className="flex min-h-11 w-full items-center justify-between rounded-xl border border-line bg-surface-muted/45 px-3.5 text-sm font-semibold text-foreground transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:hidden"
        >
          <span>Filters</span>
          <span className="flex items-center gap-2 text-foreground-muted">
            {activeFilterCount > 0 ? (
              <span className="rounded-full bg-accent/20 px-2 py-0.5 font-mono text-xs text-accent">
                {activeFilterCount}
              </span>
            ) : null}
            <span aria-hidden="true">{filtersOpen ? "−" : "+"}</span>
          </span>
        </button>

        {/* Selects: Account, Category, Sort */}
        <div
          id="transaction-filter-controls"
          className={`${filtersOpen ? "flex" : "hidden"} w-full flex-wrap items-center gap-2.5 sm:flex sm:w-auto`}
        >
          <Select
            aria-label="Filter by account"
            name="transactionAccount"
            options={accountOptions}
            value={filters.accountId ?? ""}
            onChange={(value) => navigate({ accountId: value === "" ? undefined : value })}
          />
          <Select
            aria-label="Filter by category"
            name="transactionCategory"
            options={categoryOptions}
            value={
              filters.uncategorized === true
                ? UNCATEGORIZED_FILTER_VALUE
                : (filters.categoryId ?? "")
            }
            onChange={handleCategoryFilterChange}
          />
          <Select
            aria-label="Sort transactions"
            name="transactionSort"
            options={sortOptions}
            value={filters.sort ?? "date_desc"}
            onChange={(value) => {
              const parsed = TransactionSortSchema.safeParse(value);
              navigate({ sort: parsed.success ? parsed.data : undefined });
            }}
          />

          {isFiltered ? (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear"
              title="Clear all filters (Esc)"
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-muted/45 px-3.5 py-2 text-xs font-semibold text-foreground-muted transition-colors hover:border-expense/40 hover:bg-expense/10 hover:text-expense focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>Clear</span>
              <span className="rounded-full bg-accent/20 px-1.5 py-0.5 font-mono text-2xs text-accent">
                {activeFilterCount}
              </span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Secondary Controls Row: Amount & Date Value Filters */}
      <div
        className={`${filtersOpen ? "flex" : "hidden"} w-full flex-wrap items-center justify-between gap-3 border-t border-line pt-3 sm:flex`}
      >
        {/* Amount Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            Amount:
          </span>
          <div className="flex items-center rounded-full border border-line bg-surface-muted/45 p-0.5">
            <button
              type="button"
              aria-label="Exact amount mode"
              aria-pressed={amountMode === "exact"}
              onClick={() => setAmountMode("exact")}
              className={`rounded-full px-2.5 py-1 font-mono text-2xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                amountMode === "exact"
                  ? "bg-surface-elevated text-accent shadow-xs"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Exact ₹
            </button>
            <button
              type="button"
              aria-label="Amount range mode"
              aria-pressed={amountMode === "range"}
              onClick={() => setAmountMode("range")}
              className={`rounded-full px-2.5 py-1 font-mono text-2xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                amountMode === "range"
                  ? "bg-surface-elevated text-accent shadow-xs"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Range ₹
            </button>
          </div>

          {amountMode === "exact" ? (
            <div className="relative flex items-center rounded-xl border border-line bg-surface-muted/45 px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
              <span aria-hidden="true" className="font-mono text-xs text-foreground-muted">
                ₹
              </span>
              <input
                type="text"
                name="transactionExactAmount"
                aria-label="Filter by exact amount"
                placeholder="Exact amount"
                value={exactAmount}
                onChange={(e) => handleExactAmountChange(e.target.value)}
                className="min-h-10 w-32 bg-transparent py-1.5 pl-1.5 text-base font-mono text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
              />
              {exactAmount !== "" && (
                <button
                  type="button"
                  onClick={() => handleExactAmountChange("")}
                  aria-label="Clear exact amount filter"
                  className="grid h-6 w-6 place-items-center text-xs text-foreground-muted hover:text-foreground"
                >
                  ✕
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <div className="relative flex items-center rounded-xl border border-line bg-surface-muted/45 px-2.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <span aria-hidden="true" className="font-mono text-xs text-foreground-muted">
                  ₹
                </span>
                <input
                  type="text"
                  name="transactionMinAmount"
                  aria-label="Minimum amount"
                  placeholder="Min"
                  value={minAmount}
                  onChange={(e) => handleMinAmountChange(e.target.value)}
                  className="min-h-10 w-20 bg-transparent py-1.5 pl-1 text-base font-mono text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
                />
                {minAmount !== "" && (
                  <button
                    type="button"
                    onClick={() => handleMinAmountChange("")}
                    aria-label="Clear min amount filter"
                    className="grid h-6 w-6 place-items-center text-xs text-foreground-muted hover:text-foreground"
                  >
                    ✕
                  </button>
                )}
              </div>
              <span className="text-xs text-foreground-muted">→</span>
              <div className="relative flex items-center rounded-xl border border-line bg-surface-muted/45 px-2.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <span aria-hidden="true" className="font-mono text-xs text-foreground-muted">
                  ₹
                </span>
                <input
                  type="text"
                  name="transactionMaxAmount"
                  aria-label="Maximum amount"
                  placeholder="Max"
                  value={maxAmount}
                  onChange={(e) => handleMaxAmountChange(e.target.value)}
                  className="min-h-10 w-20 bg-transparent py-1.5 pl-1 text-base font-mono text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
                />
                {maxAmount !== "" && (
                  <button
                    type="button"
                    onClick={() => handleMaxAmountChange("")}
                    aria-label="Clear max amount filter"
                    className="grid h-6 w-6 place-items-center text-xs text-foreground-muted hover:text-foreground"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Date Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            Date:
          </span>
          <div className="flex items-center rounded-full border border-line bg-surface-muted/45 p-0.5">
            <button
              type="button"
              aria-label="Exact date mode"
              aria-pressed={dateMode === "single"}
              onClick={() => setDateMode("single")}
              className={`rounded-full px-2.5 py-1 font-mono text-2xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                dateMode === "single"
                  ? "bg-surface-elevated text-accent shadow-xs"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Single date
            </button>
            <button
              type="button"
              aria-label="Date range mode"
              aria-pressed={dateMode === "range"}
              onClick={() => setDateMode("range")}
              className={`rounded-full px-2.5 py-1 font-mono text-2xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                dateMode === "range"
                  ? "bg-surface-elevated text-accent shadow-xs"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Range
            </button>
          </div>

          {dateMode === "single" ? (
            <DatePicker
              name="transactionExactDate"
              aria-label="Filter by date"
              placeholder="Filter by date"
              clearable
              value={toISTDateInputValue(filters.from)}
              onChange={handleExactDateChange}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <DatePicker
                name="transactionFrom"
                aria-label="From date"
                placeholder="From date"
                clearable
                value={toISTDateInputValue(filters.from)}
                onChange={(val) => navigate({ from: startOfISTDay(val) })}
              />
              <DatePicker
                name="transactionTo"
                aria-label="To date"
                placeholder="To date"
                clearable
                value={toISTDateInputValue(filters.to)}
                onChange={(val) => navigate({ to: endOfISTDay(val) })}
              />
            </div>
          )}
        </div>
      </div>

      {/* Quick Presets Row (Dates & Amounts) */}
      <div className="flex w-full flex-wrap items-center justify-between gap-y-2 border-t border-line pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            Quick dates:
          </span>
          <button
            type="button"
            onClick={() => applyPreset("today")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => applyPreset("yesterday")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            Yesterday
          </button>
          <button
            type="button"
            onClick={() => applyPreset("this-month")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => applyPreset("30-days")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            Last 30 Days
          </button>
          <button
            type="button"
            onClick={() => applyPreset("this-year")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            This Year
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            Quick amounts:
          </span>
          <button
            type="button"
            onClick={() => applyAmountPreset("under-500")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            &lt; ₹500
          </button>
          <button
            type="button"
            onClick={() => applyAmountPreset("500-2000")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            ₹500 – ₹2k
          </button>
          <button
            type="button"
            onClick={() => applyAmountPreset("2000-10000")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            ₹2k – ₹10k
          </button>
          <button
            type="button"
            onClick={() => applyAmountPreset("over-10000")}
            className="min-h-9 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1"
          >
            &gt; ₹10k
          </button>
        </div>
      </div>

      {/* Active Filter Badges */}
      {isFiltered && (
        <div className="flex w-full flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
          <span className="font-mono text-2xs font-semibold text-foreground-muted uppercase">
            Active:
          </span>
          {filters.q !== undefined && filters.q !== "" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
              <span>Search: &quot;{filters.q}&quot;</span>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="hover:text-foreground focus-visible:outline-none"
                aria-label="Remove search filter"
              >
                ×
              </button>
            </span>
          )}
          {filters.accountId !== undefined && (
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
              <span>
                Account:{" "}
                {(accounts.data ?? []).find((a) => a.id === filters.accountId)?.name ?? "Selected"}
              </span>
              <button
                type="button"
                onClick={() => navigate({ accountId: undefined })}
                className="hover:text-foreground focus-visible:outline-none"
                aria-label="Remove account filter"
              >
                ×
              </button>
            </span>
          )}
          {(filters.categoryId !== undefined || filters.uncategorized === true) && (
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
              <span>
                Category:{" "}
                {filters.uncategorized === true
                  ? "Uncategorized"
                  : ((categories.data ?? []).find((c) => c.id === filters.categoryId)?.name ??
                    "Selected")}
                {filters.includeSubcategories === true ? " + subcategories" : ""}
              </span>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    categoryId: undefined,
                    includeSubcategories: undefined,
                    uncategorized: undefined
                  })
                }
                className="hover:text-foreground focus-visible:outline-none"
                aria-label="Remove category filter"
              >
                ×
              </button>
            </span>
          )}
          {dateBadgeLabel !== null && (
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
              <span>{dateBadgeLabel}</span>
              <button
                type="button"
                onClick={() => navigate({ from: undefined, to: undefined })}
                className="hover:text-foreground focus-visible:outline-none"
                aria-label="Remove date filter"
              >
                ×
              </button>
            </span>
          )}
          {amountBadgeLabel !== null && (
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
              <span>{amountBadgeLabel}</span>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    amountMinor: undefined,
                    minAmountMinor: undefined,
                    maxAmountMinor: undefined
                  })
                }
                className="hover:text-foreground focus-visible:outline-none"
                aria-label="Remove amount filter"
              >
                ×
              </button>
            </span>
          )}
          {sortBadgeLabel !== null && (
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-glow px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
              <span>{sortBadgeLabel}</span>
              <button
                type="button"
                onClick={() => navigate({ sort: undefined })}
                className="hover:text-foreground focus-visible:outline-none"
                aria-label="Reset sort to default"
              >
                ×
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
