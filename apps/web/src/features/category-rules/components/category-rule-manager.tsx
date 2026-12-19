"use client";

import {
  formatSignedCompactMinor,
  type Category,
  type CategoryRule,
  type CategoryRulesOverview,
  type TransactionType
} from "@treasury-ops/shared";
import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  AnimatedList,
  AnimatedListItem,
  BorderGlow,
  CountUp,
  RubberSegment,
  SpotlightCard
} from "@/components/bits";
import { Select, type SelectOption } from "@/components/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard, StatCardLabel } from "@/components/ui/stat-card";
import { glyphFor, IconGlyph, lighten, useCategories } from "@/features/categories";
import { userErrorMessage } from "@/lib/errors";
import { usePrivacy } from "@/lib/privacy/privacy-context";
import { toast } from "@/lib/toast";

import {
  useCategoryRules,
  useCreateCategoryRule,
  useDeleteCategoryRule
} from "../hooks/use-category-rules";
import { useCategoryRulesOverview } from "../hooks/use-category-rules-overview";
import { parseCreateCategoryRuleInput } from "../model/rule-form";
import { CreateRuleRow } from "./create-rule-row";
import { DeleteRuleDialog } from "./delete-rule-dialog";
import { RuleRow } from "./rule-row";
import { RuleTester } from "./rule-tester";

type RuleSortOption = "pattern_asc" | "recent_desc" | "category_asc";
type KindFilter = "all" | TransactionType;
type ViewMode = "grouped" | "flat";

function isRuleSortOption(value: string): value is RuleSortOption {
  return value === "pattern_asc" || value === "recent_desc" || value === "category_asc";
}

function dotStyle(color: string | undefined): CSSProperties | undefined {
  if (color === undefined) return undefined;
  return { background: `linear-gradient(145deg, ${lighten(color, 0.18)}, ${color})` };
}

export function CategoryRuleManager({
  initialRules,
  initialOverview
}: Readonly<{
  initialRules: CategoryRule[];
  initialOverview?: CategoryRulesOverview | null | undefined;
}>): ReactNode {
  const { privacyMode } = usePrivacy();
  const overviewQuery = useCategoryRulesOverview(initialOverview);
  const overview = overviewQuery.data ?? initialOverview ?? undefined;
  const rules = useCategoryRules(overview?.rules ?? initialRules);
  const categories = useCategories();
  const createRule = useCreateCategoryRule();
  const deleteRule = useDeleteCategoryRule();

  const [pattern, setPattern] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState<RuleSortOption>("pattern_asc");
  const [viewMode, setViewMode] = useState<ViewMode>("grouped");
  const [deletingRule, setDeletingRule] = useState<CategoryRule | null>(null);
  const [sandboxSeed, setSandboxSeed] = useState("");

  const rawRules = useMemo(() => rules.data ?? initialRules, [rules.data, initialRules]);
  const rawCategories = useMemo(() => categories.data ?? [], [categories.data]);
  const activeCategories = useMemo(
    () => rawCategories.filter((cat) => !cat.isArchived),
    [rawCategories]
  );

  // Analytics Metrics
  const totalRules = rawRules.length;
  const coveredCategoryIds = useMemo(
    () => new Set(rawRules.map((rule) => rule.categoryId)),
    [rawRules]
  );

  const coveredCount = activeCategories.filter((cat) => coveredCategoryIds.has(cat.id)).length;
  const totalActiveCount = activeCategories.length;
  const coveragePercent =
    totalActiveCount > 0 ? Math.round((coveredCount / totalActiveCount) * 100) : 0;

  const expenseRulesCount = useMemo(
    () =>
      rawRules.filter((r) => {
        const cat = rawCategories.find((c) => c.id === r.categoryId);
        return cat?.kind !== "income";
      }).length,
    [rawRules, rawCategories]
  );
  const incomeRulesCount = totalRules - expenseRulesCount;

  const uncoveredCategories = useMemo(
    () => activeCategories.filter((cat) => !coveredCategoryIds.has(cat.id)),
    [activeCategories, coveredCategoryIds]
  );

  // Filter & Sort Rules
  const filteredRules = useMemo(() => {
    let list = rawRules;

    // Search query
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((rule) => {
        const category = rawCategories.find((cat) => cat.id === rule.categoryId);
        const categoryName = category?.name ?? "";
        return rule.pattern.toLowerCase().includes(q) || categoryName.toLowerCase().includes(q);
      });
    }

    // Kind filter
    if (kindFilter !== "all") {
      list = list.filter((rule) => {
        const category = rawCategories.find((cat) => cat.id === rule.categoryId);
        return (category?.kind ?? "expense") === kindFilter;
      });
    }

    // Specific category filter
    if (selectedCategoryFilter !== "") {
      list = list.filter((rule) => rule.categoryId === selectedCategoryFilter);
    }

    // Sort
    return [...list].sort((a, b) => {
      if (sortBy === "recent_desc") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === "category_asc") {
        const catA = rawCategories.find((cat) => cat.id === a.categoryId)?.name ?? "";
        const catB = rawCategories.find((cat) => cat.id === b.categoryId)?.name ?? "";
        return catA.localeCompare(catB);
      }
      return a.pattern.localeCompare(b.pattern);
    });
  }, [rawRules, rawCategories, searchQuery, kindFilter, selectedCategoryFilter, sortBy]);

  // Grouped by Category Map
  const groupedRules = useMemo(() => {
    const map = new Map<string, { category: Category | undefined; rules: CategoryRule[] }>();
    for (const rule of filteredRules) {
      const cat = rawCategories.find((c) => c.id === rule.categoryId);
      const key = rule.categoryId;
      const existing = map.get(key);
      if (existing !== undefined) {
        existing.rules.push(rule);
      } else {
        map.set(key, { category: cat, rules: [rule] });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const nameA = a.category?.name ?? "Unavailable";
      const nameB = b.category?.name ?? "Unavailable";
      return nameA.localeCompare(nameB);
    });
  }, [filteredRules, rawCategories]);

  async function submitCreate(): Promise<void> {
    const parsed = parseCreateCategoryRuleInput({ pattern, categoryId });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the rule details");
      return;
    }
    try {
      await createRule.mutateAsync(parsed.data);
      setPattern("");
      setCategoryId("");
      toast.success("Category rule created");
    } catch (error: unknown) {
      toast.error(userErrorMessage(error, "Could not create this rule."));
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (deletingRule === null) return;
    try {
      await deleteRule.mutateAsync(deletingRule.id);
      setDeletingRule(null);
      toast.success("Category rule deleted");
    } catch (error: unknown) {
      toast.error(userErrorMessage(error, "Could not delete this rule."));
    }
  }

  function handleQuickAddForCategory(targetCategoryId: string): void {
    setCategoryId(targetCategoryId);
    const element = document.getElementById("new-rule-pattern");
    element?.focus();
  }

  const categoryFilterOptions: readonly SelectOption[] = [
    { value: "", label: "All Categories" },
    ...activeCategories.map((c) => ({ value: c.id, label: `${c.name} (${c.kind})` }))
  ];

  return (
    <section className="w-full space-y-5">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Tools / Automation
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Category rules
            </h1>
          </div>

          <Link
            href="/categories"
            className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface-muted/45 px-3.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            Manage categories →
          </Link>
        </div>
      </BorderGlow>

      {/* KPI Summary Analytics Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatCard padding="sm" spotlightColor="var(--color-accent)">
          <StatCardLabel>Active Rules</StatCardLabel>
          <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            <CountUp value={totalRules} />
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            {expenseRulesCount} expense · {incomeRulesCount} income
          </p>
        </StatCard>

        <StatCard padding="sm" spotlightColor="var(--color-chart-2)">
          <StatCardLabel>Category Coverage</StatCardLabel>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tnum font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              <CountUp
                value={overview?.coveragePercent ?? coveragePercent}
                format={(v: number) => `${Math.round(v)}%`}
              />
            </span>
            <span className="tnum font-mono text-xs text-foreground-muted">
              ({overview?.coveredCategoryCount ?? coveredCount}/
              {overview?.activeCategoryCount ?? totalActiveCount})
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              style={{ width: `${overview?.coveragePercent ?? coveragePercent}%` }}
              className="h-full rounded-full bg-accent transition-all duration-300"
            />
          </div>
        </StatCard>

        <StatCard padding="sm" spotlightColor="var(--color-income)">
          <StatCardLabel>Auto-Match Rate (90d)</StatCardLabel>
          <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-income sm:text-3xl">
            {overview !== undefined ? (
              <CountUp
                value={overview.autoMatchRatePct}
                format={(v: number) => `${Math.round(v)}%`}
              />
            ) : (
              `${expenseRulesCount}`
            )}
          </p>
          <p className="tnum mt-1 text-xs text-foreground-muted">
            {overview !== undefined
              ? `${overview.autoMatchedCount}/${overview.recentExpenseCount} recent expenses`
              : "Expense rule patterns"}
          </p>
        </StatCard>

        <StatCard padding="sm" spotlightColor="var(--color-warning)">
          <StatCardLabel>Needs Rules</StatCardLabel>
          <p className="tnum mt-2 font-mono text-2xl font-bold tracking-tight text-warning sm:text-3xl">
            <CountUp value={uncoveredCategories.length} />
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            {overview !== undefined && overview.topUnmatchedMerchants.length > 0
              ? `${overview.topUnmatchedMerchants.length} top unmatched merchants`
              : "Categories unassigned"}
          </p>
        </StatCard>
      </div>

      {overview !== undefined && overview.topUnmatchedMerchants.length > 0 ? (
        <SpotlightCard spotlightColor="var(--color-warning)" className="p-4">
          <p className="mb-2.5 flex items-center gap-1.5 font-mono text-2xs font-semibold tracking-wider text-warning uppercase">
            <Sparkles className="h-3.5 w-3.5" /> Unmatched Merchants — click to create a rule
          </p>
          <div className="flex flex-wrap gap-2">
            {overview.topUnmatchedMerchants.map((merchant) => (
              <button
                key={merchant.description}
                type="button"
                onClick={() => {
                  setPattern(merchant.description);
                  setSandboxSeed(merchant.description);
                  const element = document.getElementById("new-rule-pattern");
                  element?.focus();
                }}
                className="inline-flex min-h-8 items-center gap-2 rounded-full border border-warning/30 bg-warning/10 px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:bg-accent-glow/40"
              >
                <span className="max-w-44 truncate font-semibold">{merchant.description}</span>
                <span className="tnum font-mono text-2xs text-foreground-muted">
                  {merchant.count}× ·{" "}
                  {privacyMode ? "₹ ••••" : formatSignedCompactMinor(merchant.totalMinor)}
                </span>
              </button>
            ))}
          </div>
        </SpotlightCard>
      ) : null}

      {/* Uncovered Categories Assistant */}
      {uncoveredCategories.length > 0 ? (
        <SpotlightCard
          hoverable={false}
          spotlightColor="var(--color-warning)"
          className="p-4.5 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm text-warning">💡</span>
              <h2 className="tnum font-mono text-2xs font-bold uppercase tracking-wider text-foreground">
                Categories without automation ({uncoveredCategories.length})
              </h2>
            </div>
            <span className="text-2xs text-foreground-muted">
              Click any category to create a rule for it
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {uncoveredCategories.slice(0, 10).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleQuickAddForCategory(cat.id)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-muted/45 px-3 py-1.5 text-xs font-semibold text-foreground transition-all hover:border-accent hover:bg-accent-glow hover:text-accent"
              >
                <span
                  style={dotStyle(cat.color)}
                  className={`grid h-4 w-4 place-items-center overflow-hidden rounded-full text-2xs ${
                    cat.color === undefined ? "bg-accent text-accent-foreground" : "text-white"
                  }`}
                  aria-hidden="true"
                >
                  <IconGlyph value={glyphFor(cat)} size={9} />
                </span>
                <span>{cat.name}</span>
                <span className="text-2xs font-bold text-accent">+</span>
              </button>
            ))}
            {uncoveredCategories.length > 10 ? (
              <span className="tnum self-center font-mono text-xs text-foreground-muted">
                +{uncoveredCategories.length - 10} more
              </span>
            ) : null}
          </div>
        </SpotlightCard>
      ) : null}

      {/* Interactive Sandbox Tester */}
      <RuleTester rules={rawRules} categories={rawCategories} initialValue={sandboxSeed} />

      {/* Creation Row */}
      <CreateRuleRow
        categories={activeCategories}
        pattern={pattern}
        categoryId={categoryId}
        existingRules={rawRules}
        isPending={createRule.isPending}
        onPatternChange={setPattern}
        onCategoryChange={setCategoryId}
        onSubmit={() => void submitCreate()}
      />

      {/* Filter and View Controls Bar */}
      <div className="glass-card space-y-3 rounded-3xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <RubberSegment
              ariaLabel="Rule list view mode"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "grouped", label: "Grouped" },
                { value: "flat", label: "Flat List" }
              ]}
            />

            {/* Kind Filter Pills */}
            <RubberSegment
              ariaLabel="Filter rules by pool kind"
              value={kindFilter}
              onChange={setKindFilter}
              options={[
                { value: "all", label: "All Rules" },
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" }
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Specific Category Select */}
            <div className="min-w-[170px]">
              <Select
                aria-label="Filter by category"
                value={selectedCategoryFilter}
                onChange={setSelectedCategoryFilter}
                options={categoryFilterOptions}
              />
            </div>

            {/* Sort Select */}
            <div className="min-w-[150px]">
              <Select
                aria-label="Sort category rules"
                value={sortBy}
                onChange={(val) => {
                  if (isRuleSortOption(val)) setSortBy(val);
                }}
                options={[
                  { value: "pattern_asc", label: "Pattern (A → Z)" },
                  { value: "recent_desc", label: "Recently Added" },
                  { value: "category_asc", label: "Category Name" }
                ]}
              />
            </div>
          </div>
        </div>

        {/* Live Search */}
        {rawRules.length > 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-muted/45 px-3.5 transition-colors focus-within:border-accent/60 focus-within:bg-surface-muted focus-within:ring-2 focus-within:ring-accent/20">
            <span className="text-sm font-semibold text-foreground-muted" aria-hidden="true">
              ⌕
            </span>
            <input
              value={searchQuery}
              name="ruleSearch"
              autoComplete="off"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search rules by pattern keyword or category name…"
              aria-label="Search category rules"
              className="min-h-10 w-full bg-transparent py-2 text-base text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
            />
            {searchQuery !== "" ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search input"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs text-foreground-muted hover:bg-surface-elevated hover:text-foreground"
              >
                ✕
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Rules Section Heading */}
      <div className="flex items-baseline justify-between pt-1">
        <h2 className="tnum text-[17px] font-bold text-foreground">
          {filteredRules.length} rule{filteredRules.length === 1 ? "" : "s"}
        </h2>
        {filteredRules.length !== rawRules.length ? (
          <span className="tnum text-xs text-foreground-muted">
            Filtered from {rawRules.length} total
          </span>
        ) : null}
      </div>

      {/* Rules List / Empty State */}
      {filteredRules.length === 0 ? (
        <EmptyState
          title="No rules yet"
          description="Add your first rule above. Next time you import a CSV, matching rows get a category suggested automatically."
        />
      ) : viewMode === "grouped" ? (
        <AnimatedList className="space-y-5">
          {groupedRules.map((group, index) => {
            const cat = group.category;
            const categoryName = cat?.name ?? "Unavailable Category";
            const kind = cat?.kind ?? "expense";

            return (
              <AnimatedListItem key={cat?.id ?? "unavailable"} index={index}>
                <div className="glass-card rounded-3xl p-4.5 sm:p-5">
                  {/* Category Header */}
                  <div className="mb-3.5 flex items-center justify-between border-b border-line pb-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        style={dotStyle(cat?.color)}
                        className={`grid h-7 w-7 place-items-center overflow-hidden rounded-xl text-xs ${
                          cat?.color === undefined
                            ? "bg-accent text-accent-foreground"
                            : "text-white"
                        }`}
                        aria-hidden="true"
                      >
                        <IconGlyph value={cat === undefined ? "?" : glyphFor(cat)} size={14} />
                      </span>
                      <div>
                        <span className="text-sm font-bold text-foreground">{categoryName}</span>
                        <span
                          className={`ml-2 rounded-full border px-2 py-0.5 text-2xs font-extrabold uppercase ${
                            kind === "income"
                              ? "border-income/30 bg-income/10 text-income"
                              : "border-expense/30 bg-expense/10 text-expense"
                          }`}
                        >
                          {kind}
                        </span>
                      </div>
                    </div>

                    <span className="tnum rounded-full border border-line bg-surface-muted/45 px-2.5 py-0.5 font-mono text-xs font-bold text-foreground-muted">
                      {group.rules.length} {group.rules.length === 1 ? "rule" : "rules"}
                    </span>
                  </div>

                  {/* Group Rules */}
                  <div className="space-y-2.5">
                    {group.rules.map((rule) => (
                      <RuleRow
                        key={rule.id}
                        rule={rule}
                        category={cat}
                        onTestPattern={(pat) => setSandboxSeed(pat)}
                        onDelete={(target) => setDeletingRule(target)}
                      />
                    ))}
                  </div>
                </div>
              </AnimatedListItem>
            );
          })}
        </AnimatedList>
      ) : (
        <AnimatedList className="flex flex-col gap-2.5">
          {filteredRules.map((rule, index) => (
            <AnimatedListItem key={rule.id} index={index}>
              <RuleRow
                rule={rule}
                category={rawCategories.find((category) => category.id === rule.categoryId)}
                onTestPattern={(pat) => setSandboxSeed(pat)}
                onDelete={(target) => setDeletingRule(target)}
              />
            </AnimatedListItem>
          ))}
        </AnimatedList>
      )}

      {/* Delete Rule Confirmation Dialog */}
      {deletingRule !== null ? (
        <DeleteRuleDialog
          rule={deletingRule}
          category={rawCategories.find((c) => c.id === deletingRule.categoryId)}
          isPending={deleteRule.isPending}
          onCancel={() => setDeletingRule(null)}
          onConfirm={() => void handleConfirmDelete()}
        />
      ) : null}
    </section>
  );
}
