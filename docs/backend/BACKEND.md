# TreasuryOps — Personal Expense Tracker: Backend Architecture

> **Stack:** Next.js (frontend) · NestJS + Node.js 24.18 LTS (API) · MongoDB Atlas (M0 → M10) · Mongoose · Better Auth · BullMQ + node-cron · Deployed on Proxmox LXC behind NPMplus
>
> **Design goals:** atomic & revertible money operations, CSV/manual/API ingestion, single-user today but multi-user-ready, boring-reliable crons, portfolio-grade code quality.

---

## 1. High-Level Architecture

```
┌─────────────────────────── Proxmox Host ───────────────────────────┐
│                                                                     │
│  ┌──────────────┐   ┌──────────────────────────────────────────┐   │
│  │  LXC: proxy  │   │  LXC: treasury-ops                              │   │
│  │  NPMplus     │──▶│  ┌────────────┐   ┌────────────────────┐ │   │
│  │  + CrowdSec  │   │  │ Next.js    │   │ NestJS API :4000   │ │   │
│  └──────────────┘   │  │ (SSR) :3000│──▶│  ├ Auth (Better    │ │   │
│                     │  └────────────┘   │  │   Auth)          │ │   │
│  ┌──────────────┐   │                   │  ├ REST modules    │ │   │
│  │ LXC: infra   │   │  ┌────────────┐   │  ├ Cron scheduler  │ │   │
│  │ Redis        │◀──┼──│ BullMQ     │◀──│  └ Import pipeline │ │   │
│  │ (queues)     │   │  │ worker     │   └─────────┬──────────┘ │   │
│  └──────────────┘   │  └────────────┘             │            │   │
│                     └──────────────────────────────┼────────────┘   │
│  ┌──────────────┐                                  │                │
│  │ LXC: n8n     │── (optional: bank-email parser ──┘ via API)       │
│  └──────────────┘                                  │                │
└────────────────────────────────────────────────────┼────────────────┘
                                                     ▼
                                        MongoDB Atlas (replica set)
                                        + nightly mongodump → NAS
```

**Why this shape:**

- **Modular monolith, not microservices.** One NestJS app with strict module boundaries (`auth`, `accounts`, `transactions`, `imports`, `budgets`, `reports`, `scheduler`). You get microservice-style separation for the portfolio narrative without the operational tax. Each module could be extracted later — that _is_ the scalability story.
- **API separate from Next.js.** Next.js stays a pure frontend (server components call the API over the LAN). This keeps the backend independently testable, lets n8n/scripts hit the same API, and mirrors real enterprise topology.
- **Redis + BullMQ** for anything long-running (CSV parsing, report generation) so HTTP requests stay fast. On a single-user system this is arguably overkill — include it because it costs little on your homelab and it's the correct pattern at scale.
- **Atlas over self-hosted Mongo:** transactions require a replica set; Atlas M0 gives you one for free, with backups and zero ops. Your Proxmox box already has enough pets.

---

## 2. Data Model

All money is stored as **integer paise** (`amountMinor: 125050` = ₹1,250.50). Never floats. Currency fixed to INR now, field kept for future-proofing.

### 2.1 Collections

#### `users` (managed by Better Auth) + `user_profiles`

Better Auth commits users in its own transaction. Profile provisioning is therefore an idempotent post-signup upsert keyed by `userId`; `AuthGuard` repeats the same upsert on an authenticated request if a transient failure prevented the signup hook from completing.

```ts
// user_profiles — app-owned extension of the auth user
{
  _id: ObjectId,
  userId: string,            // Better Auth user id
  displayName: string,
  locale: 'en-IN',
  timezone: 'Asia/Kolkata',
  createdAt: Date, updatedAt: Date
}
```

#### `accounts` — where money lives

```ts
{
  _id: ObjectId,
  userId: string,
  name: string,              // "HDFC Savings", "ICICI Credit Card", "Cash"
  type: 'bank' | 'credit_card' | 'cash' | 'wallet' | 'investment',
  currency: 'INR',
  openingBalanceMinor: number,
  // balanceMinor is a DERIVED CACHE, updated inside the same txn as writes.
  // Source of truth is always SUM(transactions). A nightly cron re-verifies.
  balanceMinor: number,
  isArchived: boolean,
  createdAt: Date, updatedAt: Date
}
```

Account details use a live, tenant-scoped read model rather than browser-side aggregation.
`GET /accounts/:id` resolves active or archived owned accounts, while
`GET /accounts/:id/insights?range=30d|90d|1y|all` returns range totals, bucketed physical cash
movement, running balances, and consumption-only category totals. The latter exclude transfers,
reversed rows, and active asset funding from spending mix while retaining compensating reversal
entries in physical movement so the net reconciles with the ledger.

#### `categories`

```ts
{
  _id: ObjectId,
  userId: string,
  name: string,              // "Food", "Commute", "Gym", "Homelab"
  parentId?: ObjectId,       // one level of nesting is plenty
  kind: 'expense' | 'income',
  icon?: string, color?: string,
  isArchived: boolean
}
```

Category names are unique only among active siblings: separate partial indexes cover root and
nested categories with `is_archived = false`. Archiving therefore releases the name immediately.
Restoring checks the same active sibling scope and returns `category.name_conflict` (409) when a
rename is required. `PUT /v1/categories/:id` updates name/icon/color/parent while rejecting
cross-kind parents, self-parenting, and descendant cycles; the tree validation is isolated in
`CategoryService.reparentCategory` so it can move behind a worker if scale warrants it. Archiving a
parent archives its active subtree atomically. Permanent deletion is allowed only for an archived
leaf with no transactions, budgets, category rules, recurring templates, staged import rows, or
spending-warning references; linked historical data is never cascaded.

Spend by category is stored and aggregated per direct category. Reports, dashboard breakdowns,
budgets, budget alerts, spending warnings and account insights apply the hierarchy on read with
`buildCategoryForest`/`buildCategoryRollupNodes` from `packages/shared/category-tree.ts`, so moving a
category needs no recompute and `monthly_rollups` keeps its meaning. Only depth-0 nodes (or every
node's `direct*` amounts) may be summed into a grand total. Archived categories stay in the tree so
their history keeps rolling up, a parent outside the user's categories makes a category a root, and
a cycle is broken at its smallest id. `categories.parent_id` has no database constraint, so readers
must not assume the link is valid.

#### `transactions` — the ledger (append-only)

```ts
{
  _id: ObjectId,
  userId: string,
  accountId: ObjectId,
  categoryId?: ObjectId,
  type: 'expense' | 'income' | 'transfer',
  amountMinor: number,           // always positive; sign derives from type
  currency: 'INR',
  occurredAt: Date,              // when the money moved
  description: string,
  tags: string[],
  source: 'manual' | 'csv_import' | 'recurring' | 'api',   // provenance

  // ---- transfer linkage (see §3.3) ----
  transferGroupId?: ObjectId,    // both legs of a transfer share this

  // ---- revertibility (see §3.2) ----
  status: 'posted' | 'reversed' | 'reversal',
  reversalOf?: ObjectId,         // set on the compensating entry
  reversedBy?: ObjectId,         // set on the original when reversed

  // ---- import lineage ----
  importBatchId?: ObjectId,
  dedupeHash?: string,             // v1, pre-migration only: sha256(userId|accountId|date|amount|normalizedDesc) — type-blind, no longer written by new imports
  dedupeFingerprintV2?: string,    // v2: sha256(v2|normalizerVersion|userId|accountId|type|date|amount|normalizedTextV2) — type-aware

  // ---- idempotency ----
  idempotencyKey?: string,       // unique sparse index; client-supplied

  createdAt: Date, updatedAt: Date
}
```

The transaction API read model also includes derived, non-persisted payment context:

```ts
{
  paymentRail: 'upi' | 'card' | 'neft' | 'rtgs' | 'imps' | 'nach' | 'unknown',
  counterpartyHandle: string | null
}
```

`TransactionRepository` computes these fields from `description` through the versioned private
narration normalizer before parsing the response with `TransactionSchema`. Create/update requests
do not accept the fields, no transaction column stores them, and absent or conflicting evidence
returns `unknown`/`null`. This same mapping covers normal transactions, reversals, imports, and both
legs of a transfer.

**Indexes**

```js
{ userId: 1, occurredAt: -1 }                          // main list view
{ userId: 1, accountId: 1, occurredAt: -1 }            // per-account view
{ userId: 1, categoryId: 1, occurredAt: -1 }           // per-category reports
{ userId: 1, dedupeHash: 1 }  (unique, sparse)         // import dedupe v1 (legacy, read-only)
{ userId: 1, dedupeFingerprintV2: 1 }  (unique, sparse) // import dedupe v2 (type-aware, active)
{ idempotencyKey: 1 }         (unique, sparse)         // write idempotency
{ importBatchId: 1 }                                   // batch revert
{ transferGroupId: 1 }                                 // transfer pairing
```

#### `import_batches` — CSV imports as a first-class, revertible unit

```ts
{
  _id: ObjectId,
  userId: string,
  accountId: ObjectId,
  filename: string,
  fileHash: string,              // sha256 of raw file — reject exact re-uploads
  mapping: {                     // saved column mapping, reusable per bank
    date: 'Txn Date', amount: 'Amount', description: 'Narration',
    dateFormat: 'DD/MM/YYYY', amountConvention: 'single_signed' | 'debit_credit_cols'
  },
  status:
    | 'pending_parse' | 'parsing' | 'staged'
    | 'commit_queued' | 'committing' | 'committed'
    | 'revert_queued' | 'reverting' | 'reverted'
    | 'failed',
  stats: { total: number, staged: number, duplicates: number, committed: number },
  committedAt?: Date, revertedAt?: Date,
  createdAt: Date
}
```

#### `staged_rows` — parse target before commit (TTL-expired)

```ts
{
  _id: ObjectId,
  batchId: ObjectId,
  rowNumber: number,
  raw: Record<string, string>,
  parsed?: { occurredAt: Date, amountMinor: number, type: string, description: string },
  suggestedCategoryId?: ObjectId,   // editable selection applied only on explicit commit
  categorySuggestion?: {
    categoryId: ObjectId,
    confidenceBps: number,
    method: 'explicit_rule' | 'exact_counterparty' | 'jaro_winkler' | 'soft_tf_idf' | 'jaccard',
    evidenceCount: number,
    algorithmVersion: number
  },
  problems: string[],               // ["unparseable date", ...]
  isDuplicate: boolean,
  include: boolean                  // user can untick rows in preview
}
// TTL index: expire staged rows 7 days after creation
```

#### `recurring_rules` — templates the cron materializes

```ts
{
  _id: ObjectId,
  userId: string,
  template: { accountId, categoryId, type, amountMinor, description, tags },
  rrule: string,                 // e.g. "FREQ=MONTHLY;BYMONTHDAY=1" (rrule lib)
  nextRunAt: Date,               // cron queries this — indexed
  lastRunAt?: Date,
  isPaused: boolean
}
```

#### `net_worth_assets` + `asset_valuations`

Loans given are receivables; loans taken are liabilities. Fixed deposits, gold, silver, and other investments are assets. The asset record stores stable metadata while every current-value change is an append-only valuation snapshot — never overwrite history.

```ts
// net_worth_assets
{
  _id: ObjectId,
  userId: string,
  kind: 'loan_receivable' | 'loan_liability' | 'fixed_deposit' | 'gold' | 'silver' | 'investment',
  name: string,
  openedAt: Date,
  maturityAt?: Date,              // FDs only
  annualRateBps?: number,         // FDs only; 650 = 6.50%
  quantityMilliUnits?: number,    // gold/silver quantity without floats
  isClosed: boolean,
  createdAt: Date, updatedAt: Date
}

// asset_valuations
{
  _id: ObjectId,
  userId: string,
  assetId: ObjectId,
  valueMinor: number,
  valuedAt: Date,
  source: 'manual' | 'maturity_projection',
  createdAt: Date
}
```

`netWorth = accounts + latest asset valuations`, where liabilities are stored as a negative valuation. Gold and silver start with manual valuations. `GET /v1/assets/market-rates` additionally exposes a globally cached, once-daily Gold API spot reference for gold and silver; it is explicitly indicative, never an IBJA/dealer buyback quote. The response preserves provider timestamps and marks a cached value stale after 27 hours. A provider failure never fabricates a replacement price.

#### `asset_market_links` + `asset_position_events`

Market-linked assets keep instrument identity separate from quantity and price. One active,
tenant-scoped link identifies the provider instrument and quote unit; changing it creates a new
revision and supersedes the previous link without rewriting historical provenance. Position events
store only positive micro-unit quantities; the event type determines direction. They are
append-only at both the service and database boundary: a correction is a linked `reversal` event,
never an update or delete. Every create/reversal route requires `Idempotency-Key`, and position
event history is cursor-paginated by `(occurredAt, id)`.

`loan_receivable` is now migrated: an additive backfill ports every legacy `loan_receivable` asset into `receivables` below (linked via `receivables.legacy_asset_id`), and `GET /assets` hides backfilled rows going forward. Legacy asset/valuation rows are left untouched for rollback safety.

#### `receivables` + `receivable_events` — Debt Given (money lent to other people)

```ts
// receivables -- identity + editable metadata only, no mutable balance
{
  id: UUID,
  userId: string,
  counterpartyName: string,
  note?: string,
  openedAt: Date,
  dueAt?: Date,
  legacyAssetId?: UUID,          // set only for migrated loan_receivable assets
  createdAt: Date, updatedAt: Date
}

// receivable_events -- append-only, no updates/deletes
{
  id: UUID,
  userId: string,
  receivableId: UUID,
  kind: 'opening' | 'repayment' | 'correction_increase' | 'correction_decrease'
      | 'legacy_increase' | 'legacy_decrease',
  amountMinor: number,           // positive safe integer
  occurredAt: Date,
  transactionId?: UUID,          // set for manual opening/repayment; one-to-one
  legacyValuationId?: UUID,      // set only for migration-derived events
  reason?: string,               // required for correction_* kinds
  createdAt: Date
}
```

Outstanding principal is derived by summing signed event effects (never a stored column), reversal-aware: a transaction-backed event stops contributing once its linked transaction is reversed. `status` (`active` | `settled` | `cancelled`) is likewise derived, never stored. Lending money and receiving principal post real `expense`/`income` transactions tagged `transactions.purpose = 'receivable_principal'` (an internal-only column, never accepted from a public transaction body) so account balances stay correct while every income/spend-interpreting report query excludes principal movement. `netWorth = accounts + non-receivable asset valuations + receivable outstanding balances`. See `docs/plans/2026-08-22-debt-given-partial-repayments.md` for the full design.

The migration that adds these tables (`apps/api/drizzle/0037_outstanding_tyrannus.sql`) hand-appends a `DO $$ ... END $$;` legacy-backfill block after its generated DDL — a deliberate, documented exception to "never edit `apps/api/drizzle/*.sql` by hand after generation" (same precedent as `0011_idempotency_request_fingerprint.sql`'s hand-appended backfill `UPDATE`). Re-running `pnpm migrate:generate` produces a new migration for further schema changes; it does not touch this file, so don't delete the `DO $$` block when regenerating around it.

#### `goals`

```ts
{
  id: UUID,
  userId: string,
  name: string,
  targetMinor: number,
  targetDate?: Date,
  fundingMode: 'linked_account' | 'tagged',
  linkedAccountId?: UUID,
  tag?: string,
  priority: number,
  status: 'active' | 'achieved' | 'abandoned',
  startedMinor: number,
  createdAt: Date, updatedAt: Date
}
```

Goals are views over the existing ledger, not a second money store. A
`linked_account` goal reports `account.balanceMinor - startedMinor`, so money
that was already in the account at creation does not inflate progress. A
`tagged` goal reports the signed sum of posted transactions carrying its tag.
Funding mode and its account/tag binding are immutable; abandon and recreate a
goal to change how progress is defined.

`GET /v1/goals/:goalId/plan` returns required monthly saving when a target date
exists. Without one, it projects a completion date from the since-creation
average contribution rate. A 02:05 IST worker sweep atomically marks completed
goals achieved and writes one `goal_achieved` outbox notification.

#### `budgets` + `budget_alert_events`

```ts
// budgets -- one lifetime configuration per (userId, categoryId)
{
  id: UUID,
  userId: string,
  categoryId: UUID,              // must belong to the user and be kind = 'expense'
  limitMinor: number,             // positive integer paise
  isArchived: boolean,
  createdAt: Date, updatedAt: Date
}

// budget_alert_events -- immutable dedup/evidence rows, never updated or deleted
{
  id: UUID,
  userId: string,
  budgetId: UUID,
  month: 'YYYY-MM',
  policyVersion: number,          // 1 today: thresholds [8000, 10000] bps
  thresholdBps: number,
  spentMinor: number, limitMinor: number,  // snapshot at the moment the threshold fired
  createdAt: Date
}
```

Budgets are current-month-only and cover their category's whole subtree (no
overall/household budget yet). `spentMinor`/`remainingMinor`/`utilizationBps`
are never cached on the row — `GET /v1/budgets` derives them live from one
bounded per-category aggregate over posted, non-transfer expense transactions
in the current IST month, rolled up through the user's hierarchy, deliberately
not the nightly
`monthly_rollups` cache (that cache doesn't exclude transfer legs; budget
progress must not inherit that semantic). Archiving a category makes any
budget attached to it "ineffective" (zeroed progress, no alerts) without
touching the budget row itself, so restoring the category or re-pointing a
new budget at it recovers cleanly. An archived descendant's spend still counts
toward an effective budget on an ancestor. Overview money totals use only the
top-most effective budgets: their subtrees cannot overlap, and a budget nested
under another is a sub-limit of the same money rather than more of it.

`GET /v1/budgets` also returns an informational, read-only `pace` result for
each item. It uses at most 12 completed Asia/Kolkata months and 100 categories
per page, with a 10,000 grouped-day row cap. Three eligible positive-spend
months select the discrete-median historical curve; fewer use explicitly
labelled linear calendar pacing. A resource bound or ineffective budget returns
an abstention instead of partial data. The result includes method, policy
version, `asOf`, input watermark, sufficiency, evidence, confidence, range and
current/projected utilization. It writes no ledger, budget, alert event, or
outbox data; notification rollout remains disabled.

`PUT /v1/budgets/:categoryId` creates, updates, or restores the one lifetime
row for that category in a single statement (Postgres `ON CONFLICT DO
UPDATE` on the `(userId, categoryId)` unique index) — there is no separate
create vs. update endpoint. `PATCH /v1/budgets/:budgetId/archive` is
recoverable (no hard delete); restoring happens by `PUT`-ing a new limit for
the same category.

A daily 08:00 IST worker-only cron (`BudgetAlertCron`, plain `@nestjs/schedule`
`@Cron`, not a dedicated BullMQ queue — the existing generic
`notification_outbox` → sweep → queue → adapter pipeline already delivers
whatever lands in the outbox, `budget_alert` included) walks every
non-archived budget, recomputes live progress, and for any threshold newly
crossed this month: locks the budget row (`SELECT ... FOR UPDATE`, so a
concurrent pass blocks and then re-reads the already-recorded thresholds
instead of racing them), inserts the missing `budget_alert_events` row(s),
and enqueues exactly one `budget_alert` outbox entry for the highest
newly-reached threshold — mirroring `GoalsProgressCron`'s direct
per-entity `withTxn` + outbox-enqueue shape.

#### `monthly_rollups` — materialized reports (cron-maintained)

```ts
{
  _id: ObjectId,
  userId: string,
  month: '2026-07',
  byCategory: [{ categoryId, spentMinor, incomeMinor, txnCount }],
  byAccount:  [{ accountId, netMinor }],
  totalExpenseMinor: number, totalIncomeMinor: number,
  computedAt: Date
}
```

#### `spending_warning_analysis_state` / `spending_warnings` (worker-computed, read-only from the API)

Postgres tables (`apps/api/drizzle/0006_spending_warnings.sql`), not part of the original Mongo
design — added per `docs/plans/2026-07-24-spending-pattern-warnings-backend.md`. One state row per
user plus append-ish warning rows (updated in place only via the reconciliation rules below, never
deleted):

```ts
// spending_warning_analysis_state — one row per user
{
  userId: string,
  detectorVersion: number,
  status: 'learning' | 'ready',        // API derives 'stale'/'unavailable' from computedAt, never persisted
  computedAt: Date,
  sourceThrough: Date,                  // the analysis boundary (start of the completed IST day) this run used
  historyStart: Date | null,            // earliest eligible expense this user has, unbounded
  baselineExpenseCount: number,
  eligibleKinds: SpendingWarningKind[]  // JSONB, parsed through a strict shared zod schema
}

// spending_warnings
{
  id: UUID,
  userId: string,
  fingerprint: string,                  // episode key — see below
  kind: 'overall_spend_spike' | 'category_spend_spike' | 'unusually_large_expense',
  severity: 'attention' | 'high',
  status: 'active' | 'dismissed' | 'resolved',
  categoryId?: UUID, transactionId?: UUID,
  windowStart: Date, windowEnd: Date,
  evidence: object,                     // strict, versioned JSONB — integer paise/bps/counts only, never a description
  detectorVersion: number,
  firstDetectedAt: Date, lastDetectedAt: Date,
  dismissedAt?: Date, resolvedAt?: Date
}
```

A worker-only daily cron (`spending-warnings.schedule`, 05:00 IST — after `rollups.refresh`,
deliberately reading raw transactions rather than the rollup cache) enqueues one BullMQ job per
user (`spending-warnings` queue, deterministic `jobId = userId + IST date + detectorVersion`). Each
job runs three pure detectors — overall 7-day spend spike vs. an 8-window baseline median, 30-day
category spend spike (Uncategorized is its own bucket) vs. a 6-window baseline median, and
unusually-large single expenses vs. a per-transaction 180-day same-category percentile baseline —
against bounded (~210-day), narrow aggregate queries, never a hydrated transaction history. A
fingerprint (detector version + kind + IST week start / IST month / transaction id, depending on
kind) gives each recurring condition a stable "episode" identity: a run upserts current findings,
preserves an existing dismissal for the same episode, and resolves formerly-active warnings that no
longer reproduce — upsert, resolution, and analysis-state update happen in one `withTxn` call.
`GET /v1/spending-warnings` only ever reads this persisted snapshot; no request path triggers
analysis.

#### `audit_log`

```ts
{
  _id: ObjectId,
  userId: string,
  action: 'txn.create' | 'txn.reverse' | 'import.commit' | 'import.revert' | ...,
  entityId: ObjectId,
  meta: object,                  // before/after snapshots for edits
  at: Date
}
```

---

## 3. Atomicity & Revertibility (the core design)

### 3.1 Every money write is a MongoDB multi-document transaction

Atlas runs as a replica set even on M0, so `session.withTransaction()` works everywhere. Wrap it once in a helper and never call `startSession` in business code:

```ts
// common/mongo-txn.ts
export async function withTxn<T>(
  conn: Connection,
  fn: (session: ClientSession) => Promise<T>
): Promise<T> {
  const session = await conn.startSession();
  try {
    // withTransaction auto-retries on TransientTransactionError
    return await session.withTransaction(fn, {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" }
    });
  } finally {
    await session.endSession();
  }
}
```

A single "create expense" then atomically does **all three or none**:

```ts
await withTxn(conn, async (session) => {
  const [txn] = await TransactionModel.create([doc], { session });
  await AccountModel.updateOne(
    { _id: doc.accountId, userId },
    { $inc: { balanceMinor: -doc.amountMinor } },
    { session },
  );
  await AuditModel.create([{ action: 'txn.create', entityId: txn._id, ... }], { session });
  return txn;
});
```

**Rules that keep transactions healthy:**

- Keep them short: no HTTP calls, no file I/O, no CSV parsing inside a session. Parse first, transact last.
- Batch commits in chunks of ~200 docs per transaction (Mongo caps txn size at 16MB oplog entry; chunking also bounds retry cost).
- `readConcern: snapshot` + `writeConcern: majority` = no torn reads, no rollback on failover.

### 3.2 Revert = compensating entry, never delete

The ledger is **append-only**. "Undo" writes a mirror-image transaction and links the pair:

```
Original:  { _id: A, type: 'expense', amountMinor: 50000, status: 'posted' → 'reversed', reversedBy: B }
Reversal:  { _id: B, type: 'income',  amountMinor: 50000, status: 'reversal', reversalOf: A }
```

Both writes + the balance `$inc` + audit entry happen in one transaction. Why this instead of `deleteOne`:

1. **History survives.** You can always answer "what did I do last Tuesday and why is the balance what it is."
2. **Reports are trivially correct** — reversals net out in aggregations; alternatively filter `status: 'posted'` for clean views.
3. **It's the pattern banks/NBFCs actually use** (you'll recognize this at Godrej: no one deletes ledger rows). Great interview material.
4. **Idempotent and safe under concurrency** — reversing an already-reversed txn is rejected by a status guard inside the transaction.

Archiving an account blocks new postings but never blocks a compensating entry.
Reversal balance updates intentionally use a separate repository path that
still scopes by `userId` while including archived accounts; transaction,
transfer, and import reversals all use that path.

**Edits** follow the same rule: an edit = reverse original + post corrected entry, linked in `audit_log` with before/after. (Allow direct in-place edit only for non-monetary fields: description, tags, category.)

Every category attached to a transaction must be active, owned by the same
user, and have the same kind as the transaction (`expense` or `income`). The
same invariant is enforced when creating/updating recurring templates and
again before committing staged import rows.

Collection-level `PATCH /v1/transactions` assigns one category to 1–200 selected transaction IDs.
The service validates the complete tenant-scoped batch, category kind, and transfer exclusion
before issuing one bulk metadata update; any invalid ID rolls back the whole batch. Each changed
transaction receives its own append-only audit row in the same database transaction, while one
`Idempotency-Key` protects the logical batch and its stored response.

### 3.3 Transfers are two legs, one atom

"Move ₹10,000 from HDFC to Cash" creates two transactions sharing a `transferGroupId` (expense leg + income leg), both balance updates, all in one Mongo transaction. Reverting a transfer reverts **both legs** — the API only accepts `transferGroupId` for transfer reverts, never a single leg.

Non-monetary metadata on a transfer is also group-scoped. Until a group-level metadata endpoint exists, `PATCH /transactions/:id` rejects transfer legs instead of changing only one half of the transfer.

An externally posted credit-card payment starts life as only the source-account expense (for
example, an n8n-ingested CRED debit). `POST /v1/credit-card-payments` accepts that existing
`transactionId`, the receiving `creditCardAccountId`, and an optional `billId`. In one `withTxn`
call it guards the source row, attaches a new `transferGroupId`, appends an equal income leg on the
card, updates only the card balance cache, and records the audit event. The bank balance is not
changed again. A supplied bill must belong to the selected card and be able to absorb the source
transaction's full amount; partial conversion is rejected because unequal transfer legs would
violate conservation. Omitting `billId` still reduces card outstanding, including for legacy cards
without generated statement bills.

### 3.4 Idempotency

Client-initiated create/update/archive/delete operations require an `Idempotency-Key` header (the client generates one UUID per logical action and reuses it for retries). General mutations store their Zod-validated response in `idempotency_records`, uniquely keyed by `(userId, operation, key)`, in the same PostgreSQL transaction as the business effect. Each record also stores a SHA-256 fingerprint of the canonicalized, validated request intent, including path identifiers. Reusing the key for the same intent returns the authoritative stored response; reusing it for different intent returns `409 common.idempotency_conflict`. No-content operations store `null` so an archive/delete replay cannot fall through to `404`.

Idempotency records are retained for 30 days. Each mutation opportunistically removes only the current user's expired records through the tenant-scoped repository index `(user_id, created_at)`, avoiding an unscoped global cleanup path.

Ledger transaction and transfer creation retain their unique transaction-key protection. Transaction and transfer-group reversals are naturally idempotent by the original transaction/group linkage: a concurrent duplicate returns the committed compensating entry or pair and sets `Idempotency-Replayed: true`. First creates return `201`; replayed creates return `200`; same-status mutations expose replay through that header.

---

## 4. CSV Import Pipeline (staged, previewable, batch-revertible)

Manual entry is fine on the Metro, but monthly statement dumps are where this earns its keep.

```
POST /imports (multipart CSV + accountId)
   │  reject if fileHash already committed
   │  202 after batch + parse command + bounded file payload commit atomically
   ▼
[Postgres workflow: pending_parse]
   │  worker-only dispatcher claims with a lease and puts only a batch pointer in Redis
   ▼
[BullMQ job: parse]                     ← csv-parse, never in the request cycle
   │  per row: normalize date/amount → compute dedupeFingerprintV2 (type-aware)
   │           + legacy v1 hash for pre-migration compatibility
   │  exact dedupe against BOTH existing transactions and rows within the file
   │  near-duplicate review evidence (advisory, never excludes a row) for
   │  same-type/amount rows within a narrow calendar-day window
   ▼
staged_rows (+ batch.status = 'staged')
   │
   ▼
GET /imports/:id/preview                ← UI shows parsed rows, flags dupes/problems,
   │                                       lets you untick rows & fix category guesses
   │
GET /imports/:id/reconciliation         ← for statement-mode uploads: live opening/closing
   │                                       balances, projected close, match/add/review counts
   ▼
POST /imports/:id/commit
   │  202 after the durable command transitions to commit_queued
   ▼
[BullMQ job: commit]
   │  chunks of 200 rows, each chunk = one Postgres transaction:
   │    insert transactions (source:'csv_import', importBatchId, dedupeFingerprintV2)
   │    update account balance by chunk net
   │  batch.status = 'committed' only after ALL chunks succeed;
   │  a mid-way crash leaves status 'staged' + partial rows, and commit is
   │  RESUMABLE: re-running skips rows whose dedupeFingerprintV2 already landed.
   │  A chunk that hits the fingerprint's unique-index conflict (a raw
   │  concurrent commit, not just a retried worker) re-checks what actually
   │  landed and retries only the genuine remainder — never double-posts.
   ▼
POST /imports/:id/revert
   │  202 after the durable command transitions to revert_queued
   ▼
[BullMQ job: revert]                    ← one bulk reversal, chunked transactions,
                                          reverses every posted txn with this batchId,
                                          batch.status = 'reverted'
```

The database row is the workflow source of truth; Redis is only a delivery mechanism. Claims carry
a UUID token, lease expiry, attempt count, availability time, correlation id, and bounded error
summary. A worker crash, expired lease, or Redis outage therefore converges through the dispatcher
without losing an accepted command. Heartbeats extend active leases between 200-row chunks.
Commit/revert request races use one conditional state transition, so repeated concurrent requests
join the same workflow instead of creating duplicate jobs. Terminal parse failures clear the stored
file; successful parsing does the same.

### Personal-history category suggestions

Import parsing asks `CategorySuggestionService` for recommendations; it never changes an existing
transaction category. The cascade is versioned and stops at the first calibrated stage: longest
explicit user rule, exact counterparty memory, Jaro-Winkler counterparty match, Soft TF-IDF token
match, then Jaccard token overlap. Low-confidence and ambiguous inputs remain uncategorized.

History reads are private and bounded to 500 strictly older rows within a 3,660-day lookback for
the same `userId` and transaction type. Only posted, categorized, non-reversed entries are
eligible. Archived or wrong-kind categories are removed before ranking. Raw descriptions are
normalized in memory and never added to logs, notification payloads, or metric labels.

The staged row stores immutable recommendation provenance separately from the editable selected
category. Committing the reviewed batch is the explicit acceptance boundary; no suggestion posts
money or mutates a category by itself. Prometheus exposes only aggregate `suggested`,
`accepted_unchanged`, `corrected`, and `dismissed` counters. Chronological evaluation compares the
rule/exact/Jaccard baseline with the approximate policy using only older labeled transactions and
requires both precision and coverage to improve before promotion.

**Details that matter for Indian bank CSVs:**

- **Column mapping is saved per account** (`import_batches.mapping`), so HDFC's `Txn Date / Narration / Withdrawal Amt / Deposit Amt` is a one-time setup. Support both single-signed-amount and separate debit/credit column conventions. Batch creation uses the database statement timestamp (not a JavaScript millisecond timestamp), so two rapid uploads still have a deterministic latest mapping.
- **Statement reconciliation mode:** the upload includes an account, exact `periodFrom` / `periodThrough` coverage, and a running/closing-balance column; a whole-month selector is only a UI shortcut. Partial ranges and multi-month statements use the same half-open IST boundaries. Parsing verifies every row is inside the selected range, validates the statement's running-balance chain, infers its opening balance from the first movement, and compares statement opening/closing balances with ledger history. The projected close includes only reviewed rows still marked to add. Commit is blocked until the opening balance, projected closing balance, running-balance chain, and all row decisions reconcile.
- **Statement row matching:** exact import fingerprints remain the first duplicate guard. Statement-mode near matches then use the existing same-account/type/exact-amount/±1-day block, with an optional bank reference appended only to matching evidence. Sufficient matches are excluded from posting and linked one-to-one to an existing transaction; ambiguous rows default to review and can either accept the suggested ledger match or be explicitly included as missing. A per-batch unique index prevents one ledger transaction from satisfying two statement rows.
- **Date parsing:** enforce explicit `dateFormat` from the mapping (`DD/MM/YYYY` default) — never auto-guess, that's how 04/07 becomes April 7th.
- **`dedupeFingerprintV2` = sha256(fingerprintVersion|normalizerVersion|userId|accountId|type|date(day)|amountMinor|normalizedTextV2)**, using the shared, versioned narration normalizer (`common/transaction-text`). Type-aware, unlike v1: a same-day/same-amount/same-narration expense and its reversal no longer collide. New imports no longer populate the legacy `dedupeHash` column; existing pre-migration rows keep it, and a type-filtered fallback lookup against it preserves compatibility without ever reinterpreting a stored v1 hash.
- **Near-duplicate review evidence**: for rows that are not exact duplicates, one bounded, tenant-scoped candidate query per file (not per row) blocks on same account/type/exact amount and a ±1 IST-day window, then scores token Jaccard similarity, exact extracted bank reference, and shared normalized counterparty key. The result is always an explicit `match` / `ambiguous` / `abstained` outcome with compact, narration-free evidence (method, confidence in basis points, algorithm version) — advisory only, it never excludes a row, and abstains rather than guessing when evidence is insufficient or ambiguous. Same-day identical transactions (two ₹20 chai UPIs) are still flagged as _possible_ dupes in preview rather than silently dropped — the user decides.
- **n8n hook:** your existing HDFC/ICICI email-parser flow can `POST /transactions` directly (source: `'api'`, with idempotency key = bank ref number). CSV and email ingestion converge on the same dedupe logic, so overlap between the two is handled automatically.

---

## 5. Auth — Better Auth

**Recommendation: [Better Auth](https://better-auth.com)** — TypeScript-native, framework-agnostic, has a MongoDB adapter, and works cleanly in the "separate Next.js frontend + Node API" topology. It gives you out of the box:

- Email/password with proper hashing (scrypt), rate-limited login
- **Passkeys plugin** — Face ID login on your iPhone 16 Plus from the train, no typing
- Cookie-based sessions (httpOnly, secure, sameSite) with rotation — better fit than JWTs here since there's one API and you want server-side revocation
- 2FA (TOTP) plugin if you expose this to the internet rather than Tailscale-only

**Topology:** Better Auth mounts _inside the NestJS app_ (it exposes a fetch-style handler you adapt to Express at `/api/auth/*`). One process owns users + sessions + business data — no token relay between Next.js and the API.

**Current registration policy:** Better Auth uses the PostgreSQL Drizzle adapter and owns
`POST /api/auth/sign-up/email`. Registration is enabled only while
`DISABLE_SIGNUP=false`, accepts passwords from 8 through 128 characters, and is limited to
10 attempts per 60 seconds through Redis secondary storage. `autoSignIn` is disabled:
successful registration returns no session, and existing-email attempts use the same outward
success posture before the user signs in normally. The existing user-create hook idempotently
ensures `user_profiles`; `AuthGuard` repeats that ensure after sign-in as the recovery path for a
transient hook failure.

```ts
// auth/better-auth.instance.ts
export const auth = betterAuth({
  database: mongodbAdapter(db),
  emailAndPassword: { enabled: true },
  plugins: [passkey(), twoFactor()],
  advanced: { cookiePrefix: "treasury-ops" },
  trustedOrigins: ["https://treasury-ops.yourdomain.tld"]
});

// auth/auth.guard.ts — NestJS guard used on every controller
@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) throw new UnauthorizedException();
    req.user = session.user;
    return true;
  }
}
```

Next.js uses the Better Auth **client SDK** for login/register/passkey UI and just forwards cookies on server-component fetches. Since it's personal: disable public signup after creating your account (`disableSignUp: true`), and consider keeping the whole thing LAN/Tailscale-only with NPMplus access lists as a second wall — CrowdSec then only matters if you ever expose it.

**Multi-tenancy discipline (even for one user):** every query in every service goes through a repository layer that injects `userId` from the session. No handler ever receives `userId` from the request body. Resource-specific repository methods take `userId` first and include it in their database predicate, including staged-import and notification-outbox operations. Intentional cross-tenant worker discovery is named with a `system` prefix, returns tenant identity with each resource ID, and every follow-up read or mutation requires both values. A static architecture test protects this contract, while integration probes verify that malformed worker payloads cannot cross tenant boundaries.

---

## Statement reconciliation assignment (review-only)

Credit-card statement parsing runs in the existing BullMQ worker. For each upload, reconciliation first
blocks candidates by `userId`, card account, posted/unclaimed status, transaction type, exact integer
amount, and a one-IST-calendar-day window. The ledger read is bounded to 50 parsed rows and 150
candidate transactions; exceeding either bound returns reviewable abstentions rather than increasing
worker cost.

Eligible rows and transactions are solved together with a deterministic rectangular Hungarian assignment.
Each row has its own dummy-unmatched column, so a match is selected only when it improves on leaving the
row unmatched and remains stable after removing that assignment. Date distance and private normalized-token
similarity are integer cost components; text can rank compatible candidates but can never create a candidate.

`bill_statement_rows.match_suggestion` stores the derived `confidenceBps`, method, integer cost evidence,
sufficiency, algorithm version, and SHA-256 input watermark. It stores no raw narration. Suggestions only
pre-fill the existing review state: parsing neither creates, changes, reverses, nor deletes ledger entries.
Aggregate metrics expose only matched, ambiguous, missing, and resource-limit counts; no narration,
transaction ID, account, or user identifier is a metric label. Rollback disables this derived
reader/algorithm version; it never removes ledger or audit records.

---

## Recurring inflow/outflow detection (shadow-only)

`recurring-detection/` is separate from the user-authored recurring-rule materializer. At 04:30
IST, a worker-role-only scheduler calls `systemFindUsersNeedingRefresh`, which returns owning
`userId` values and enqueues deterministic `userId + IST date + detector version` BullMQ jobs. The
API role exits before discovery. Every subsequent history read and result write takes that
`userId` first and filters on it.

Each job reads at most 5,001 rows to disclose a 5,000-row ceiling from the previous 365 days. Only
posted, non-transfer transactions whose occurrence, creation, and latest-update timestamps are at
or before the requested `asOf` are eligible. The pure detector separates income from expense,
groups by the PR 02 private normalized counterparty/narration evidence, splits clearly different
amount bands, and evaluates weekly, biweekly, semimonthly, calendar-monthly, quarterly, and annual
cadences. Amount median/MAD and all ratios use the PR 03 integer statistics; weighted products use
`bigint` intermediates. Missing counterparties, insufficient histories, irregular/tied cadences,
row ceilings, and the 30-second runtime ceiling produce explicit abstention or degraded evidence.

Detected results are immutable revisions in `detected_recurring_streams`; membership rows link the
existing transaction IDs without copying or changing money. Each revision stores detector and
scoring-policy versions, confidence, cadence, amount behavior, sufficiency, evidence, next expected
date, SHA-256 input watermark, and `supersedes_stream_id`. `recurring_detection_runs` is the only
mutable operational record: its unique tenant/version/as-of/digest key and capped progress count
make retries idempotent and failed jobs resumable. Detection runs before any transaction; stream
and member persistence uses short `withTxn` calls with member batches capped at 200.

Promotion is not implied by an in-sample confidence score. The PR 04 rolling-origin harness trains
on chronological prefixes only and reports aggregate mature-stream precision, coverage, next-date,
and next-amount decision metrics against an inactive baseline. Version 1 remains shadow-only unless
at least four complete decision windows, at least 80% mature-stream precision, and a measured
true-positive improvement without additional false positives are demonstrated. There is no list or
review API in this change: no visible claim, notification, recurring-rule creation, or ledger write
can result. Rollback stops the scheduler/worker or reader promotion; additive derived rows may be
retained because the ledger, recurring rules, audit log, and outbox are untouched.

---

## 6. Cron Jobs & Background Work (the Proxmox dividend)

Scheduling via `@nestjs/schedule` for triggers, but **every job body runs through BullMQ** so jobs are retryable, observable (Bull Board dashboard), and survive process restarts. All schedules in `Asia/Kolkata`.

Every in-process cron first enters `ScheduledRunCoordinator`. The coordinator creates a
deterministic run ID from the job name plus its IST day/minute schedule window and atomically claims
that `scheduled_job_runs` row with a UUID token and one-hour lease. Multiple worker replicas can
receive the same Nest schedule tick, but only the database lease winner executes the body. Each run
durably records status, attempts, start/completion times, duration, processed item count, and a
bounded failure summary.

A worker-only watchdog runs every 15 minutes under the same leadership mechanism. It marks expired
leases failed, emits `scheduler.run_overlong`, emits `scheduler.run_missing` when a previously-seen
job exceeds its expected cadence, and removes terminal history older than 30 days. Operators can
inspect `scheduled_job_runs` directly when reconstructing a missed or failed schedule window.

| Job                              | Schedule                | What it does                                                                                                                                                                                                                                                   |
| -------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `recurring.materialize`          | `0 1 * * *` (01:00)     | Finds `recurring_rules` with `nextRunAt <= now`, posts each templated txn **in its own transaction**, advances `nextRunAt` via rrule in the same txn. Idempotency key = `ruleId + scheduledDate` so a crashed run can't double-post rent.                      |
| `recurring.reconciliation-sweep` | `15 1 * * *` (01:15)    | Worker-only recovery pass over recent unreconciled API transactions. It preserves the discovered owner `userId`, then re-enters tenant-scoped matching so email-before-materialization and historical hook failures cannot leave duplicate recurring postings. |
| `rollups.refresh`                | `0 2 * * *` (02:00)     | Recomputes current + previous month `monthly_rollups` via aggregation pipeline. Dashboard reads rollups, never raw aggregation.                                                                                                                                |
| `balances.verify`                | `0 3 * * 0` (Sun 03:00) | Recomputes every account balance from `SUM(transactions)` and compares to the cached `balanceMinor`. Any drift → GlitchTip alert. This is the self-auditing safety net for the derived cache.                                                                  |
| `budgets.alert`                  | `0 8 * * *` (08:00)     | Evaluates budget thresholds against rollups; sends ntfy/Telegram push ("Food at 84% with 9 days left").                                                                                                                                                        |
| `backup.dump`                    | `0 4 * * *` (04:00)     | `mongodump` from Atlas → your NAS, gzip, keep 30 dailies + 12 monthlies. Atlas M0 has no PITR — this cron **is** your backup strategy. Test restore quarterly.                                                                                                 |
| `recurring_detection.schedule`   | `30 4 * * *` (04:30)    | Worker-only owner discovery enqueues bounded, retry-safe recurring inflow/outflow shadow analysis. No recurring rule, notification, or ledger transaction is created.                                                                                          |
| `staging.sweep`                  | TTL index               | Mongo TTL index expires `staged_rows` after 7 days — no cron needed.                                                                                                                                                                                           |
| `month.report`                   | `0 9 1 * *`             | Renders last month's summary (top categories, MoM delta, biggest txns) → ntfy/email.                                                                                                                                                                           |
| `spending-warnings.schedule`     | `0 5 * * *` (05:00)     | Enqueues one `spending-warnings` BullMQ job per user with posted transactions (bounded attempts, exponential backoff). Each job re-runs the three spend-pattern detectors and reconciles `spending_warnings` — see §2.1 above.                                 |

API-key transaction creation performs recurring reconciliation inside the same `withTxn` as the
incoming ledger insert, balance delta, and audit row. A matching scheduled placeholder is reversed
atomically; a reconciliation failure rolls the incoming write back so the source can retry with the
same idempotency key. Automatic matching requires either a shared mandate/reference token or a
strong normalized-counterparty match plus exact amount in the three-day occurrence window.
Amount/date-only evidence is queued for review rather than silently reversing money.

---

## 7. API Surface (REST)

All routes behind `AuthGuard`; validation via `zod` schemas shared with the frontend (`packages/shared` in the monorepo). Errors follow RFC 7807 problem+json.

```
POST   /transactions                    create (Idempotency-Key required)
PATCH  /transactions                    assign one category to 1–200 selected transactions (Idempotency-Key required)
GET    /transactions?from&to&accountId&categoryId&q&cursor   cursor-paginated
GET    /transactions/insights        current IST-month activity, largest posted expense,
                                     top spending category, and logical lifetime count
GET    /transactions/:id                tenancy-scoped detail
PATCH  /transactions/:id                non-monetary fields only (Idempotency-Key required; transfer legs rejected)
POST   /transactions/:id/reverse        compensating entry
POST   /transfers                       two-leg atomic transfer
POST   /transfers/:groupId/reverse

POST   /imports                         upload CSV (multipart)
GET    /imports                         batch history
GET    /imports/accounts/:accountId/mapping  last mapping for an owned active account
GET    /imports/:id/preview             staged rows + dupe flags
GET    /imports/:id/reconciliation      live statement balance and row-decision summary
PATCH  /imports/:id/rows/:rowId         toggle include / fix category / accept ledger match
POST   /imports/:id/commit
POST   /imports/:id/revert

GET    /accounts | POST /accounts | PATCH /accounts/:id/archive
GET    /accounts/:id                     active or archived tenant-scoped detail
GET    /accounts/:id/insights?range      complete-range balance, movement, and spending read model
GET    /categories?includeArchived=true | POST /categories | PUT /categories/:id
PATCH  /categories/:id/archive | PATCH /categories/:id/unarchive
DELETE /categories/:id/permanent              archived, unreferenced leaves only
GET    /category-rules | POST /category-rules | DELETE /category-rules/:id
GET    /assets | POST /assets | POST /assets/:id/close   (POST kind=loan_receivable is a deprecated
                                                          compat path -> creates a receivable instead)
GET    /assets/:id/valuations | POST /assets/:id/valuations
POST   /assets/market-linked              atomically creates an investment/metal asset, its active
                                         market-instrument link, valuation, and opening position
GET    /assets/:id/market-link | POST /assets/:id/market-link
GET    /assets/:id/position-events?cursor&limit | POST /assets/:id/position-events
GET    /assets/:id/position                 reproducible net quantity replayed from position events
POST   /assets/:id/position-events/:eventId/reversals

GET    /net-worth                       accounts + non-receivable assets + receivables breakdown

GET    /receivables?status&cursor       Debt Given: cursor-paginated, filtered by active/settled/
                                        cancelled/all
POST   /receivables                     lend now (moves an account) or record an already-lent
                                        opening balance (Idempotency-Key required)
GET    /receivables/:id                 current derived detail
PATCH  /receivables/:id                 counterparty/note/due date only
GET    /receivables/:id/events          cursor-paginated append-only history
POST   /receivables/:id/repayments      receive into an account or link an existing posted income
                                        transaction (Idempotency-Key required)
POST   /receivables/:id/corrections     reasoned correction_increase/decrease (Idempotency-Key required)
GET    /profile                         read-only app profile
GET    /recurring | POST /recurring | PATCH /recurring/:id
GET    /recurring/stats                 rule counts + next-30-days cash-flow/category forecast
                                        + rolling 12-month totals and per-rule projections
GET    /budgets | PUT /budgets/:categoryId | PATCH /budgets/:budgetId/archive

GET    /reports/monthly/:month          reads monthly_rollups
GET    /reports/cashflow?from&to
GET    /export/csv?from&to&accountId&categoryId&uncategorized&amountMinor&
       minAmountMinor&maxAmountMinor&sort&q&tag
                                        all posted transactions matching the transaction-page filters

GET    /spending-warnings?kind&severity&cursor&limit   reads the persisted snapshot only, never scans
POST   /spending-warnings/:warningId/dismiss           Idempotency-Key required; scoped to the episode

/api/auth/*                             Better Auth handler
GET    /healthz                         liveness (Beszel/uptime checks)
GET    /docs                            Interactive API documentation (Stoplight Elements)
GET    /openapi.json                    Live OpenAPI 3.1 specification JSON
```

Legacy gold/silver `quantityMilliUnits` values are retained as compatibility caches; migration
`0039_late_legacy_metal_positions` adds one `legacy_backfill` opening event for each legacy asset
that has no position history.

`POST /asset-fundings/investments` and `POST /transactions/:id/asset-funding` accept optional
position metadata for an already market-linked asset. When supplied, the ledger transaction,
funding record, and purchase position event are committed together; reversing the funding appends
the corresponding position reversal.

Cursor pagination (`occurredAt + _id` compound cursor), not offset — offset paginating a growing ledger degrades and skips rows under concurrent writes. Opaque cursor strings are JSON + UTF-8 + base64url via `common/pagination/cursor.ts`; each list keeps its own payload schema so existing client-held cursors still decode.

---

## 8. NestJS Module Layout

```
apps/api/src/
├─ main.ts                    helmet, cookie-parser, pino-http, zod filter
├─ app.module.ts
├─ auth/                      Better Auth instance + guard + decorators
├─ common/                    withTxn, idempotency interceptor, problem+json filter,
│                             pagination utils, money utils (paise ↔ display)
├─ accounts/                  controller / service / repository / schemas
├─ categories/
├─ transactions/              + reversal.service.ts, transfer.service.ts
├─ imports/                   + parser.processor.ts (BullMQ), dedupe.service.ts
├─ recurring/
├─ recurring-detection/       pure cadence/scoring evaluation + immutable shadow snapshots
├─ receivables/                Debt Given: repository / policy / reversal-policy / service /
│                             idempotent mutation service / controller
├─ net-worth/                  accounts + non-receivable assets + receivables breakdown
├─ budgets/
├─ reports/                   aggregation pipelines + rollup reader
├─ spending-warnings/         detector (pure) + queue/processor + worker-only 05:00 IST schedule
├─ scheduler/                 cron definitions → enqueue BullMQ jobs
└─ notifications/             ntfy/Telegram adapter
```

Conventions: controllers do HTTP only; services own business rules and transactions; repositories own Mongoose and always take `userId`. `pino` structured logs shipped to your existing **GlitchTip** for error tracking; `/healthz` watched by **Beszel**.

**Future GenAI hooks (deliberate seams, not scope creep):**

- Category recommendations deliberately remain local, deterministic, explainable, and based only
  on the owner's private history. Cross-user models and LLM category mutation are out of scope.
- A `/reports/ask` endpoint ("how much did I spend on commute vs last quarter?") over the rollups is a clean LangChain/LangGraph.js showcase on real personal data.

---

## 9. Deployment & Ops (Proxmox)

- **LXC (Debian 12, 2 vCPU / 2GB)** running Docker Compose: `api`, `web`, `worker`. Redis runs as separately managed shared infrastructure; each application receives its own authenticated URL, database number, and key prefix. Images are built by a GitHub Action, pulled via `docker compose pull && up -d` (or Watchtower, which you already know from the arr-stack).
- **NPMplus** vhost `treasury-ops.yourdomain.tld` → web:3000, `/api` → api:4000; CrowdSec in front if internet-exposed, otherwise Tailscale-only and skip the drama.
- **Config:** `.env` in the LXC (Atlas URI, Better Auth secret, ntfy topic); never in the repo. Atlas network access: allow only your home IP / use a static egress via your router, plus a dedicated DB user scoped to this database.
- **Observability you already run:** Beszel (container metrics + healthz), GlitchTip (API + worker error tracking), Bull Board mounted at `/admin/queues` behind auth.
- **Backups:** the §6 mongodump cron to NAS + your existing NAS backup routine. The database _is_ the product here — this is the one ops task that isn't optional.

## 10. Build Order

| Phase                          | Scope                                                                               | Definition of done                                                  |
| ------------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **1. Ledger core** (wk 1–2)    | Auth, accounts, categories, manual txns with transactions + reversal, balance cache | Can log chai on the Metro and undo it; balance always reconciles    |
| **2. CSV pipeline** (wk 3–4)   | Upload → stage → preview → commit → revert; HDFC + ICICI mappings                   | Import a real statement, revert the whole batch, re-import clean    |
| **3. Automation** (wk 5)       | Recurring rules, rollups, budget alerts, backup cron, verify cron                   | Rent auto-posts on the 1st exactly once; ntfy pings at 80% budget   |
| **4. Reports & polish** (wk 6) | Monthly report, cashflow, CSV export, passkeys, monthly summary push                | Face-ID login; month-end summary lands on your phone                |
| **5. GenAI layer** (later)     | Embedding-based categorizer, `/reports/ask` NL queries                              | The interview story: "production ledger + RAG over my own finances" |

---

# PART II — Enterprise Hardening (Cross-Cutting Concerns)

## 11. API Versioning & Contracts

- **URI versioning:** everything under `/v1/...` from day one (`app.enableVersioning({ type: VersioningType.URI })`). Cheap now, impossible to retrofit cleanly later.
- **OpenAPI Schema & Live Documentation:** `@asteasolutions/zod-to-openapi` generates the spec from the shared zod schemas. The spec is served live at `/api/openapi.json`. Interactive Stoplight Elements documentation is served dynamically at `/api/docs` (with a per-route custom Content Security Policy). The Next.js client is generated from this spec (`openapi-typescript`) — frontend/backend drift becomes a compile error, not a runtime bug.
- **Shared zod schemas** in `packages/shared` remain the single source of truth: zod → DTO validation at runtime, zod → OpenAPI via `zod-openapi`, zod → TS types at compile time. One definition, three enforcement points.

## 12. Configuration & Secrets

- **Fail-fast env validation:** a `zod` schema parses `process.env` at bootstrap; a missing `MONGODB_URI`, `REDIS_URL`, `TRUSTED_ORIGINS`, `BETTER_AUTH_SECRET`, or `BETTER_AUTH_URL` kills the process at startup with a named error, never a 3 a.m. `undefined` deep in a request. The API development command loads the ignored repository-root `.env`, then optional `.env.development.local` overrides via Node's `--env-file` flags; production continues to inject its environment externally.
- **Secrets:** you already run **Vaultwarden** — keep the canonical copies there; deploy-time injection via `sops`-encrypted `.env` in the repo (age key lives only on the LXC) or Docker secrets. Rule: plaintext secrets exist only inside the container's env, never in git, never in images.
- **Config tiers:** `local` (mongodb-memory-server) / `staging` / `prod` — same image, different env. No `if (NODE_ENV === ...)` branches in business code.

## 13. Database Discipline

- **Migrations:** `migrate-mongo` with versioned, ordered migration files (indexes, JSON-schema validators, backfills). CI runs migrations against an ephemeral replica set; deploy runs them before the new API version boots (compose `depends_on` a one-shot migrate container). Rule: **no index or validator is ever created by application code or by hand in Atlas.**
- **Server-side JSON Schema validators** on `transactions` and `accounts` as a second wall behind zod — catches any future script/n8n write that bypasses the API. `validationLevel: 'moderate'` so old docs don't block migrations.
- **Connection hygiene:** maxPoolSize tuned (10 is plenty), `serverSelectionTimeoutMS: 5000`, retryable writes on. A `/readyz` endpoint checks Mongo + Redis ping — Beszel watches `/healthz` (liveness), compose healthcheck watches `/readyz` (readiness).
- **Seed & fixtures:** idempotent seed script (default categories, demo account) used by local dev, staging, and e2e tests alike.

## 14. Resilience & Correctness Under Failure

- **Graceful shutdown:** on SIGTERM — stop accepting HTTP, let in-flight requests finish (10s budget), pause BullMQ workers after current job, close Mongo/Redis, exit 0. NestJS `enableShutdownHooks()` + explicit BullMQ `worker.close()`. This is what makes deploys zero-drama.
- **Outbox pattern for notifications:** budget alerts and monthly reports are written to
  `notification_outbox` **inside the same Postgres transaction** as the state change that triggered
  them; a worker drains the outbox with retries. The system sweep emits
  `{ userId, notificationId }`, that pair is validated in the BullMQ payload, and every follow-up
  operation uses both predicates. Before an external call, the worker atomically transitions the row
  from `pending` to `delivering` with a UUID claim token, ten-minute lease, attempt count,
  last-attempt timestamp, and bounded error summary. Only that token can acknowledge `sent` or
  release a failed attempt. An expired lease is dispatchable again, so a worker crash cannot strand
  the row and concurrent jobs cannot both send under a live claim.
- **Notification delivery semantics:** the outbox row ID is the stable adapter idempotency key on
  every retry. Adapters whose provider supports deduplication must forward it. Providers without
  deduplication remain **at-least-once**: a crash after the provider accepts a message but before the
  database acknowledgement can produce a duplicate after the lease expires. Ledger writes never
  wait on notification delivery.
- **Dead-letter queue:** BullMQ jobs that exhaust retries land in a DLQ visible in Bull Board + GlitchTip alert. `imports` jobs are the main customer.
- **Circuit breaker on outbound calls** (ntfy/Telegram): 5 failures → open 60s → half-open probe. A down notification service must never back-pressure the ledger.
- **Clock discipline:** LXC syncs NTP; all cron idempotency keys use `Asia/Kolkata` _calendar dates_, not timestamps, so a DST-less IST is still explicit and a re-run at 01:05 can't differ from 01:00.

## 15. Security Hardening

- **Rate limiting:** `@nestjs/throttler` backed by Redis — global 300 req/min keyed by session user when present (client IP otherwise, with `trust proxy` so NPMplus `X-Forwarded-For` is honored). `POST /v1/imports` is a tighter 5/hour bucket. Better Auth applies its own Redis-backed limits on `/api/auth/*` (100/min global, 10/min on email sign-in/sign-up). Health, readiness, and metrics are unthrottled.
- **Upload and body hardening:** JSON bodies are capped at 256 KiB. Malformed JSON returns `400 common.malformed_request`; oversized JSON returns `413 common.payload_too_large` — both RFC 7807, not a generic 500. CSV uploads abort at the Multer parser when they exceed 5 MB (`413 import.file_too_large`) before buffering a larger body; MIME + extension + 50k-row checks remain in the import service. CSV **export** still prefixes `=`, `+`, `-`, `@` cells with `'` to neutralize formula injection.
- **Headers & sessions:** helmet defaults, strict CORS (single origin), Better Auth cookies `httpOnly + secure + sameSite=strict`, session rotation on privilege change.
- **AuthZ tests as a first-class suite:** every repository method takes `userId`; the test plan (§TESTING.md) includes a dedicated cross-tenant probe suite that tries to read/write another user's data through every endpoint. This suite existing is the multi-user readiness proof.
- **Supply chain:** Renovate bot on the repo, `npm audit` + `trivy` image scan in CI (fail on critical), lockfile committed, Docker base images pinned by digest.
- **Audit completeness:** every mutating endpoint writes `audit_log` in-transaction; audit entries are write-once (no update/delete route exists, JSON-schema validator forbids mutation).

## 16. Observability (upgrade from "logs + GlitchTip")

- **Implemented correlation:** `x-request-id` is accepted or generated per request. Queue producers copy it into zod-validated job payloads, and workers restore it as the structured-log `reqId`. One id follows an upload from the API into its parse worker.
- **OpenTelemetry:** auto-instrumentation for HTTP/Mongoose/BullMQ/Redis exporting OTLP → a tiny **Grafana LGTM stack** (or just Tempo+Grafana) in an `observability` LXC. Traces answer "why was commit slow" without printf debugging.
- **Implemented metrics:** authenticated `/api/v1/metrics` exposes RED counters/duration by bounded route pattern, live BullMQ depth/failures, `withTxn` retries/outcomes/duration, worker-heartbeat age, Redis-backed balance-drift count/verification age, and low-cardinality recurring-detection outcomes/resource totals. See `docs/backend/OBSERVABILITY-RUNBOOK.md`.
- **SLOs (yes, for one user — they're the point):** p95 write < 150 ms LAN, p95 dashboard read < 100 ms (rollup-backed), import commit of 1k rows < 30 s, error budget: zero balance-drift events.
- **Log retention:** pino → Loki, 30 days; audit_log in Mongo is permanent (it's data, not logs).

## 17. Performance & Scalability Posture

- **Read path:** dashboard reads hit `monthly_rollups` + Redis cache (60s TTL, busted on write via key `user:{id}:reports:*`). Raw aggregations only for ad-hoc date ranges.
- **Write path:** target is human-scale (single-digit writes/sec) but tested to 200 writes/sec in k6 — headroom is proven, not assumed.
- **Known scale levers, in order, if ever needed:** Atlas M0→M10 (more RAM/IOPS) → move worker to its own LXC → read-model denormalization → shard by `userId` (schema is already shard-key-ready since every index is `userId`-prefixed). Documenting the levers _is_ the scalability plan; pulling them early is waste.
- **Query budget in CI:** an integration test runs `explain()` on the 5 hottest queries and fails if any becomes a COLLSCAN — index regressions caught before deploy.

## 18. Environments, CI/CD & Release

```
dev (laptop, mongodb-memory-server) → staging (LXC, Atlas db: treasury-ops-stg) → prod (LXC, Atlas db: treasury-ops)
```

- **CI (GitHub Actions):** lint + typecheck → unit → integration (ephemeral replset) → e2e (testcontainers: app+redis) → build images → trivy scan → push GHCR → auto-deploy staging.
- **Prod deploy:** manual approval → SSH deploy step runs `migrate && compose pull && compose up -d` → smoke test hits `/readyz` + one write/reverse cycle against a canary account → rollback = redeploy previous tag (images are immutable, migrations are additive-only by policy).
- **Release hygiene:** conventional commits, changelog generated, every image tagged with git SHA; `/healthz` returns the running SHA so "what's deployed" is one curl.

## 19. Disaster Recovery (runbook, not vibes)

- **RPO: 24h** (nightly mongodump; tighten to 1h later via Atlas M10 PITR if this ever holds money-critical data). **RTO: 1h** — documented restore: new Atlas cluster → `mongorestore` → update env → redeploy.
- **Quarterly restore drill** (calendar reminder): restore latest dump to `treasury-ops-drill` db, run the balance-verify job against it, confirm zero drift, tear down. A backup that's never been restored is a rumor.
- **Failure matrix documented in-repo:** LXC dies (rebuild from compose + env from Vaultwarden, ~20 min), Atlas region outage (wait — accepted risk for personal), NAS dies (dumps also rclone'd to B2/Drive weekly), repo dies (GitHub + local remote).

## 20. Cash-flow forecast (read-only rollout)

`GET /api/v1/insights/cash-flow-forecast?days=30|60|90` returns the latest immutable worker snapshot, or `null` while there is no evaluated snapshot. Each worker run reads its inputs once, selects the variable-spend model once, and persists one snapshot per horizon (30, 60 and 90 days). Only the 30-day range is marked `eligibleForHorizon`; 60/90-day ranges are scaled from 30-day residuals and are presented as indicative until their own rolling-origin evaluation satisfies the versioned accuracy gate.

`GET /api/v1/insights/cash-flow-forecast/overview?days=30|60|90` powers the `/cash-flow` page in one call. It is read-only and never computes a snapshot: it returns `status: "pending"` (with per-horizon availability) until the worker has produced one, otherwise the latest snapshot for the requested horizon (falling back to the nearest available horizon), a daily projected path with the range spread linearly across the window, the dated scheduled events (mature recurring streams and unpaid card bills — the same `scheduledCashEvents` definition the worker sums), the lowest projected point, the first negative day, and the last 30 snapshots as a projection trend. The scheduled events are read live, so `scheduleDriftMinor` reports how far the current schedule has moved from the snapshot's assumptions; the path end equals the snapshot point plus that drift.

`POST /api/v1/insights/cash-flow-forecast/recompute` (requires `Idempotency-Key`) queues an on-demand worker run for the caller and returns `202`. The BullMQ job id is derived from the user and the idempotency key, so replays collapse onto one job, and the snapshot insert is itself idempotent on its retry key. The HTTP role only enqueues; computation stays in the worker.

The worker reads no more than 365 days/5,000 posted rows per tenant and writes only one retry-safe snapshot key (`user`, deterministic `asOf`, horizon, model version, input digest). It excludes transfers, investment balances, credit-card purchases, and already-linked card payments from variable cash spending; unpaid card bills are added once at their due date. Mature recurring-detection streams supply known inflows/outflows. Forecast snapshots, including range coverage and input watermark, are append-only and never create notifications, transfers, or ledger entries.

Candidate variable-spend models are chronological seasonal-naive, trailing median, and fixed-point SES. Croston/SBA/TSB are considered only for sufficiently long, intermittent personal histories. Ranges are empirical residual quantiles labelled `historical_range`; observed coverage is published instead of making a probabilistic or financial-advice claim. If history, row budget, or evaluation is insufficient, the snapshot abstains from variable-spend forecasting and retains known cash flow only.
