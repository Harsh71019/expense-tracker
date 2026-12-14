# TreasuryOps UI & API Revamp Checklist

**Branch:** `feat/web-react-bits-ui` (merged with `origin/main` at `299e173`)  
**Date:** 2026-12-13  
**Total App Routes:** 37 (`35` under `apps/web/src/app/(app)` + `2` under `apps/web/src/app/(auth)`)

---

## 1. Revamp Blueprint (Inspired by Dashboard, Lifetime & Accounts)

Commit `ab1fc61` applied a baseline glass/React Bits pass across older components, while **Dashboard (`/`)**, **Lifetime (`/lifetime`)**, **Accounts (`/accounts`)**, **Safety (`/safety`)**, and **Auth (`/login`, `/register`)** established the full revamp standard:

### Backend / API Pattern

1. **Single-call aggregated Overview / Pulse endpoints** (`GET /v1/<domain>/overview` or `/pulse`) returning pre-computed summaries, breakdowns, and chart series in one round-trip (eliminating client/SSR fan-outs).
2. **Consistent time-window or month scoping** (`range=30d|90d|1y|all` or `period=YYYY-MM` in `Asia/Kolkata`), plus lightweight mutation endpoints where inline editing helps (e.g. `PATCH /v1/accounts/:accountId`).
3. **Shared Zod contracts in `packages/shared`** exported to OpenAPI (`apps/api/src/openapi/registry.ts`) and regenerated into the typed web client (`pnpm gen:client`).

### Frontend / UI Pattern

1. **Compact top control bar** replacing tall legacy `PageHeader` blocks: title/month stepper pill, `RubberSegment` range/status switchers, live status badge, quick cross-hub pill links, and compact pill primary CTA (`Button`).
2. **4-card Accountability KPI strip** using `SpotlightCard` + `CountUp` (`BorderGlow` / `GlareHover` where appropriate) for the 4 most important metrics at a glance.
3. **Hero Bento Card** highlighting overall net/runway/allocation health with clickable segments that filter the workspace below.
4. **Recharts Analytics Panel** (multi-series comparison, cashflow/pace curves, category mix, or payoff projections) inside a glass card.
5. **Interactive Filter/Search/Sort Bar + `AnimatedList` Cards** with slide-over drawers and modal dialogs for create/edit/archive/reconcile actions.
6. **React Bits primitives** available in `apps/web/src/components/bits/`: `AnimatedList`, `Aurora`, `BlurText`, `BorderGlow`, `CountUp`, `GlareHover`, `GooeyNav`, `GradientText`, `LineSidebar`, `RubberSegment`, `ShinyText`, `SpotlightCard`.

---

## 2. Already Revamped / New Pages (6 routes)

- [x] **`/` (Dashboard)** — `apps/web/src/app/(app)/page.tsx`, `apps/web/src/features/dashboard/components/dashboard-overview.tsx`
  - _APIs:_ `GET /v1/dashboard/{salary-pulse, cards-overview, monthly-pace, investment-pulse, spend-mix, top-spending, recurring-forecast, recent-activity}`
  - _UI:_ Month stepper bar, 4-card `SalaryAccountabilityCards`, `SalaryPulseHero`, `CardsPulsePanel`, `MonthlyPacePanel`, `MonthBreakdownPanel`, `InvestmentPulsePanel`, `ActivityCommitmentsPanel`.
- [x] **`/lifetime` (Lifetime)** — `apps/web/src/app/(app)/lifetime/page.tsx`, `apps/web/src/features/lifetime/components/lifetime-overview.tsx`
  - _APIs:_ `GET /v1/dashboard/lifetime-stats`
  - _UI:_ `BlurText` header + span pill, `LifetimeHeroCards`, `SalaryProgressionPanel`, `YearlyJourneyPanel`, `IncomeFreelanceBento`, `HallOfFameBento`.
- [x] **`/accounts` (Accounts)** — `apps/web/src/app/(app)/accounts/page.tsx`, `apps/web/src/features/accounts/components/accounts-workspace.tsx`
  - _APIs:_ `GET /v1/accounts/overview`, `PATCH /v1/accounts/:accountId`
  - _UI:_ Compact control bar with `RubberSegment` (`30D`/`90D`/`1Y`), `AccountsKpiStrip`, `AccountsTreasuryHero`, `AccountsAnalyticsPanel`, search/type/sort bar, `AnimatedList` of `AccountCard`s, modal dialogs, pill buttons.
- [x] **`/safety` (Safety)** — `apps/web/src/app/(app)/safety/page.tsx`
  - _Note:_ Split out from Dashboard in `73c3770` with `BlurText` header + `SafetyStatusPanel`, `DataReadinessPanel`, `EssentialBurnCard`. (Optionally add a 4-card KPI strip later if desired.)
- [x] **`/login` & `/register` (Auth)** — `apps/web/src/app/(auth)/layout.tsx`, `apps/web/src/features/auth/components/auth-hero-showcase.tsx`
  - _UI:_ Theme-aware rotating hero showcase + Server Actions auth updates.

---

## 3. Remaining Pages Not Yet Revamped (31 routes)

### Priority A — Core Money & Credit Workspaces

- [x] **`/emis`** (`apps/web/src/app/(app)/emis/page.tsx`, `apps/web/src/features/emis/components/emi-workspace.tsx`) — _Revamped with `GET /v1/emis/overview`, `EmiKpiStrip`, `EmiLiabilityHero`, `EmiAnalyticsPanel`, `EmiWorkspace`, and `APP_HUBS` wiring._
- [x] **`/emis/[emiId]`** (`apps/web/src/app/(app)/emis/[emiId]/page.tsx`, `apps/web/src/features/emis/components/emi-plan-detail.tsx`) — _Revamped with `BlurText` header, 4-card KPI strip, `BorderGlow` upcoming banner, and Recharts amortization chart._

- [x] **`/transactions`** (`apps/web/src/app/(app)/transactions/page.tsx`, `apps/web/src/features/transactions/components/txn-list.tsx`) — _Revamped with `GET /v1/transactions/overview?range=30d|90d|1y`, `TransactionsKpiStrip`, `TransactionsAnalyticsPanel`, `RubberSegment` range switcher, and compact pill control bar._

- [x] **`/bills`** (`apps/web/src/app/(app)/bills/page.tsx`, `apps/web/src/features/bills/components/bill-list.tsx`) — _Revamped with `GET /v1/bills/overview`, `BillKpiStrip`, `BillUtilizationHero`, `BillsAnalyticsPanel` (6M trend & card split), `RubberSegment` status tabs, and one-click `PayBillSheet`._

- [x] **`/bills/[billId]`** (`apps/web/src/app/(app)/bills/[billId]/page.tsx`, `apps/web/src/features/bills/components/bill-detail.tsx`) — _Revamped with compact top bar + `BlurText`, 4 KPI cards (`BillSummary`), and `BorderGlow` lifecycle stepper (`BillLifecycle`)._

- [x] **`/recurring`** (`apps/web/src/app/(app)/recurring/page.tsx`, `apps/web/src/features/recurring/components/recurring-manager.tsx`) — _Revamped with `GET /v1/recurring/overview` (consolidating all 6 server fetches into one call), `RubberSegment` workspace tabs (`Rules`/`Detected`/`Reconcile`/`Upcoming`), 4 KPI cards (`RecurringOverviewKpiStrip`), Recharts cadence/category `DonutChart`, and 30-day upcoming strip._

- [x] **`/transfers`** (`apps/web/src/app/(app)/transfers/page.tsx`, `apps/web/src/features/transfers/components/transfer-list.tsx`) — _Revamped with `GET /v1/transfers/overview` (`30d`/`90d`/`1y`), `TransfersKpiStrip`, `TransfersAnalyticsPanel` (corridors & flow timeline), `RubberSegment` range switcher, and `AnimatedList` paired transfer cards._

- [x] **`/debts-given`** (`apps/web/src/app/(app)/debts-given/page.tsx`, `apps/web/src/features/receivables/components/receivable-manager.tsx`) — _Revamped with `GET /v1/receivables/overview`, `ReceivableRecoveryHero`, `ReceivableKpiStrip`, `ReceivableAgingPanel` (aging buckets & per-person chart), `RubberSegment` status tabs, and quick `RecordRepaymentSheet`._

- [x] **`/debts-given/[receivableId]`** (`apps/web/src/app/(app)/debts-given/[receivableId]/page.tsx`, `apps/web/src/features/receivables/components/receivable-detail.tsx`) — _Revamped with compact top bar + `BlurText`, recovery progress hero, 4 KPI cards, and event timeline bento._

---

### Priority B — Wealth, Planning & Intelligence

- [x] **`/assets`** (`apps/web/src/app/(app)/assets/page.tsx`, `apps/web/src/features/assets/components/asset-manager.tsx`)
  - _Current state:_ Legacy `PageHeader` + `NetWorthHero` + `NetWorthAllocationCard`.
  - _New API ideas:_ `GET /v1/assets/overview` (`30d`/`90d`/`1y`/`all` net worth history curve, invested cost vs current valuation, unrealized gain per asset kind, stale-valuation warnings).
  - _New UI ideas:_ Compact bar (`RubberSegment` range + pill links to `/portfolio-import` & `/debts-given`) + 4 KPI cards (Net Worth, Total Assets, Liabilities, Unrealized P&L) + Recharts net-worth & allocation bento + search/kind `RubberSegment` grid.

- [x] **`/assets/[assetId]`** (`apps/web/src/app/(app)/assets/[assetId]/page.tsx`, `apps/web/src/features/assets/components/asset-detail.tsx`)
  - _Current state:_ Legacy detail layout (`ab1fc61` polish only).
  - _New UI ideas:_ Compact header + 4 KPI cards (Current Value, Cost Basis, Unrealized Gain, Last Updated) + Recharts valuation history curve + disposal/valuation action drawers.

- [x] **`/budgets`** (`apps/web/src/app/(app)/budgets/page.tsx`, `apps/web/src/features/budgets/components/budgets-page.tsx`)
  - _Current state:_ Legacy `PageHeader` + grouped cards (`Attention` / `On Track`).
  - _New API ideas:_ `GET /v1/budgets/overview?period=YYYY-MM` (total budgeted vs spent vs remaining, pace vs `daysElapsed/daysInMonth`, 6-month adherence trend, unbudgeted spend leakage).
  - _New UI ideas:_ Dashboard-style month stepper pill + 4 KPI cards + Hero budget-pace gauge + Recharts budgeted-vs-actual grouped bar chart + interactive budget drawer.

- [x] **`/goals`** (`apps/web/src/app/(app)/goals/page.tsx`, `apps/web/src/features/goals/components/goal-manager.tsx`)
  - _Current state:_ Legacy `PageHeader` + N+1 `getGoalPlan(goal.id)` fan-out inside `page.tsx`.
  - _New API ideas:_ `GET /v1/goals/overview` (replaces N+1 `getGoalPlan` loop: returns active/achieved goals with plans, monthly savings allocation vs free surplus, projected completion timeline, safety buffer status).
  - _New UI ideas:_ Compact bar + 4 KPI cards (Total Saved, Target Remaining, Monthly Allocation, On-Track Ratio) + Recharts feasibility timeline + goal bento cards with instant contribution drawer.

- [x] **`/goals/[goalId]`** (`apps/web/src/app/(app)/goals/[goalId]/page.tsx`, `apps/web/src/features/goals/components/goal-detail.tsx`)
  - _Current state:_ Legacy detail layout.
  - _New UI ideas:_ Progress hero + 4 KPI cards (Saved, Monthly Pace, Projected Date, Buffer Impact) + contribution trend chart + ledger/manual contribution bento.

- [x] **`/cash-flow`** (`apps/web/src/app/(app)/cash-flow/page.tsx`, `apps/web/src/features/cashflow-forecast/components/cashflow-workspace.tsx`) — _Revamped with `GET /v1/insights/cash-flow-forecast/overview?days=30|60|90` (daily path + range, scheduled events, lowest point, projection trend) and `POST .../recompute`; compact bar with `RubberSegment` horizon switcher + recompute pill, `CashflowKpiStrip`, `CashflowRunwayHero` (clickable flow breakdown filters events), daily Recharts trajectory with event markers, `CashflowEventsPanel`, and `CashflowEvidencePanel`. Worker now persists 30/60/90-day snapshots per run._
  - _Current state:_ Legacy `PageHeader` + `SpotlightCard`s + `CashflowForecastChart`.
  - _New API ideas:_ Enrich `GET /v1/insights/forecasting` (or add `/overview`) with best/base/worst confidence bands, lowest projected balance date, and upcoming large inflow/outflow event markers.
  - _New UI ideas:_ Compact bar with `RubberSegment` (`30D`/`60D`/`90D`) + 4 KPI cards (Starting Cash, Projected End Balance, Lowest Runway Point, Net Delta) + full-width Recharts area chart + scheduled cash events list.

- [x] **`/reports`** (`apps/web/src/app/(app)/reports/page.tsx`, `apps/web/src/features/reports/components/report-page.tsx`)
  - _Current state:_ Legacy `PageHeader` + single-month rollup view.
  - _New API ideas:_ `GET /v1/reports/overview?month=YYYY-MM` (adds MoM & 3-month rolling average deltas, savings rate comparison, category variance, and account net-flow summary).
  - _New UI ideas:_ Dashboard-style month stepper pill + 4 KPI cards (Income, Spend, Invested, Savings Rate with MoM deltas) + Recharts category/trend panels + CSV/pack export pill button.

- [x] **`/insights`** (`apps/web/src/app/(app)/insights/page.tsx`, `apps/web/src/features/insights/components/dashboard-home.tsx`)
  - _Current state:_ Legacy pre-redesign `DashboardHome` (duplicates BalanceCard + AccountsPanel + QuickAdd + RecentActivity with old `PageHeader`).
  - _New API ideas:_ `GET /v1/insights/overview` (MoM anomaly callouts, weekend-vs-weekday burn, merchant creep, subscription creep, runway highlights) — or retire/redirect `/insights` if redundant with `/`.
  - _New UI ideas:_ If kept as Insights Hub: Hero insight digest + 4 KPI cards + Recharts habit/day-of-week & merchant trend bento.

- [x] **`/spending-warnings`** (`apps/web/src/app/(app)/spending-warnings/page.tsx`, `apps/web/src/features/spending-warnings/components/spending-warnings-page.tsx`)
  - _Current state:_ Legacy `PageHeader` + filter/list.
  - _New API ideas:_ `GET /v1/spending-warnings/overview` (active alerts by severity, estimated monthly savings if resolved, category spike sparklines, last analysis timestamp).
  - _New UI ideas:_ Compact bar with "Run scan" pill button + `RubberSegment` severity/status filter + 4 KPI cards + warning cards with inline impact sparklines.

---

### Priority C — Operations, Ingestion & Tools

- [x] **`/add`** (`apps/web/src/app/(app)/add/page.tsx`, `apps/web/src/features/quick-add/components/quick-add-form.tsx`)
  - _Current state:_ Legacy `PageHeader` + `QuickAddForm`.
  - _New API ideas:_ Optional `GET /v1/transactions/quick-presets` (recent/frequent merchant + category + account combinations for 1-tap prefill).
  - _New UI ideas:_ Compact header + `RubberSegment` mode toggle (`Expense`/`Income`/`Investment`/`Transfer`) + quick-preset chips + glass entry card.

- [x] **`/review`** (`apps/web/src/app/(app)/review/page.tsx`, `apps/web/src/features/review-inbox/components/review-inbox-page.tsx`)
  - _Current state:_ Legacy `PageHeader` + `RubberSegment` + `StatCard`s.
  - _New API ideas:_ Batch approve/dismiss endpoint (if missing) + summary metrics (avg resolution time, rule-match coverage %).
  - _New UI ideas:_ Compact bar + 4-card `SpotlightCard` KPI strip + split triage view (`AnimatedList` queue on left, transaction context + suggested rule on right).

- [x] **`/categories`** (`apps/web/src/app/(app)/categories/page.tsx`, `apps/web/src/features/categories/components/category-manager.tsx`)
  - _Current state:_ Legacy `PageHeader` + category cards.
  - _New API ideas:_ `GET /v1/categories/overview?period=YYYY-MM` (combines categories, monthly spend/budget utilization, uncategorized count, and rule hit counts in one call).
  - _New UI ideas:_ Compact bar + `RubberSegment` (`All`/`Expense`/`Income`/`Investment`) + 4 KPI cards + Recharts top-category bar chart + glass category cards.

- [x] **`/category-rules`** (`apps/web/src/app/(app)/category-rules/page.tsx`, `apps/web/src/features/category-rules/components/category-rule-manager.tsx`)
  - _Current state:_ Legacy `PageHeader` + rule rows + inline tester.
  - _New API ideas:_ `GET /v1/category-rules/overview` (total rules, % of last 90d transactions auto-categorized, top unmatched merchants, per-rule hit counts).
  - _New UI ideas:_ KPI strip (Auto-Match Rate %, Active Rules, Unmatched Merchants) + 2-column workspace (rules list + live pattern tester / suggested rules drawer).

- [x] **`/imports`** (`apps/web/src/app/(app)/imports/page.tsx`, `apps/web/src/features/imports/components/import-wizard.tsx`)
  - _Current state:_ Legacy `PageHeader` + stepper + batch list.
  - _New API ideas:_ `GET /v1/imports/overview` (total batches, rows imported, deduped rows, failed batches).
  - _New UI ideas:_ Glass upload dropzone hero + 4 KPI cards + pill stepper + `AnimatedList` import history.

- [x] **`/portfolio-import`** (`apps/web/src/app/(app)/portfolio-import/page.tsx`, `apps/web/src/features/portfolio-imports/components/portfolio-import-wizard.tsx`)
  - _Current state:_ Raw `<main>` wrapper + wizard.
  - _New API ideas:_ Preview diff summary (new folios, matched assets, valuation delta).
  - _New UI ideas:_ Align shell/header with `/assets` + CAS dropzone hero + preview diff KPI strip.

- [x] **`/export`** (`apps/web/src/app/(app)/export/page.tsx`, `apps/web/src/features/export/components/export-csv-form.tsx`)
  - _Current state:_ Legacy `PageHeader` + form.
  - _New API ideas:_ `GET /v1/export/preview` (row count, date span, total inflow/outflow estimate before download).
  - _New UI ideas:_ Compact header + bento preset cards (`This Month`, `FY Tax Pack`, `Full Ledger`) + live preview KPI strip + pill download button.

---

### Priority D — Detail Sub-Pages, Settings & Utility Routes

- [x] **`/accounts/[accountId]`** (`apps/web/src/app/(app)/accounts/[accountId]/page.tsx`, `apps/web/src/features/accounts/components/account-detail.tsx`)
  - _Note:_ `/accounts` was revamped in `d7afc2e`, but `account-detail.tsx` still uses the older layout/StatCard mix — align its header, `RubberSegment` range switcher, and KPI strip with `AccountsWorkspace`.
- [x] **`/transactions/[transactionId]`** (`apps/web/src/app/(app)/transactions/[transactionId]/page.tsx`, `apps/web/src/features/transactions/components/txn-detail.tsx`)
  - _Note:_ Align receipt/audit/reversal layout into a clean glass bento detail view.
- [x] **`/settings`** (`apps/web/src/app/(app)/settings/page.tsx`, `apps/web/src/app/(app)/settings/settings-tab-list.tsx`)
  - _Note:_ Replace `PageHeader` + plain tab bar with compact bar + `RubberSegment` / `GooeyNav` + bento cards across Profile, Appearance, Income, Protection, Reserves, API Keys.
- [x] **`/settings/api-keys`** (`apps/web/src/app/(app)/settings/api-keys/page.tsx`, `apps/web/src/features/api-keys/components/api-key-manager.tsx`)
  - _Note:_ Legacy `PageHeader` + list; align with `/settings` Developer Access bento.
- [x] **`/onboarding`** (`apps/web/src/app/(app)/onboarding/page.tsx`)
  - _Note:_ Legacy `Breadcrumbs` + `PageHeader` + wizard; upgrade to glass diagnostic stepper + readiness score hero.
- [x] **`/more`** (`apps/web/src/app/(app)/more/page.tsx`)
  - _Note:_ Plain grid of `mainNavItems`; group by the 5 `APP_HUBS` (`Overview`, `Money`, `Plan`, `Wealth`, `Tools`) using `SpotlightCard`s.

---

## 4. Cleanup & Sequencing Notes

1. **Immediate wiring fix:** Add `"/emis"` to `APP_HUBS` (`money` hub `prefixes` and `subLinks`) in `apps/web/src/components/app-shell/sections.ts` so the top navigation hub highlights properly on `/emis` and `/emis/[emiId]`.
2. **Suggested rollout order:**
   - **Wave 1:** `/emis` + `/emis/[emiId]` + `sections.ts` fix (currently lacks even baseline React Bits polish)
   - **Wave 2:** `/transactions`, `/bills`, `/recurring`, `/budgets`, `/goals` (replace N+1 `getGoalPlan` calls with `/v1/goals/overview`)
   - **Wave 3:** `/assets`, `/cash-flow`, `/reports`, `/debts-given`, `/transfers`
   - **Wave 4:** Decide `/insights` role (AI/anomaly digest vs redirect to `/`), then `/review`, `/spending-warnings`, `/categories`, `/category-rules`, `/imports`, `/portfolio-import`, `/export`, `/settings`, `/accounts/[accountId]`, `/transactions/[transactionId]`, `/onboarding`, `/more`
