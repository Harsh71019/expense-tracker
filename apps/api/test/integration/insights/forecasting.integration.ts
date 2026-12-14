import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CashflowForecastOverviewSchema } from "@treasury-ops/shared";

import { AccountRepository } from "../../../src/accounts/account.repository.js";
import { withTxn } from "../../../src/common/db/db-txn.js";
import { creditCardBills, detectedRecurringStreams } from "../../../src/common/db/schema/index.js";
import { ForecastingRepository } from "../../../src/insights/forecasting/forecasting.repository.js";
import { ForecastingService } from "../../../src/insights/forecasting/forecasting.service.js";
import { assertLedgerInvariants } from "../support/assert-ledger-invariants.js";
import { createTestDb, insertTestUser } from "../support/postgres-test-db.js";
import type { TestDb } from "../support/postgres-test-db.js";

const USER_A = "forecast-user-a";
const USER_B = "forecast-user-b";
const AS_OF = new Date("2026-08-16T00:00:00.000Z");

describe("ForecastingService (integration)", () => {
  let testDb: TestDb;
  let repository: ForecastingRepository;
  let service: ForecastingService;

  beforeAll(async () => {
    testDb = await createTestDb();
    await insertTestUser(testDb.db, USER_A);
    await insertTestUser(testDb.db, USER_B);
    const accounts = new AccountRepository(testDb.db);
    await withTxn(testDb.db, (tx) =>
      accounts.create(USER_A, { name: "Savings", type: "bank", openingBalanceMinor: 5_000_000 }, tx)
    );
    const card = await withTxn(testDb.db, (tx) =>
      accounts.create(USER_A, { name: "Regalia", type: "credit_card", openingBalanceMinor: 0 }, tx)
    );
    await withTxn(testDb.db, (tx) =>
      accounts.create(USER_B, { name: "Other", type: "bank", openingBalanceMinor: 9_000_000 }, tx)
    );

    const streamBase = {
      userId: USER_A,
      cadence: "monthly" as const,
      state: "mature" as const,
      amountBehavior: "fixed" as const,
      madAmountMinor: 0,
      confidenceBps: 9_000,
      supersedesStreamId: null,
      detectorVersion: 1,
      inputWatermark: { asOf: AS_OF, rowCount: 6, digest: "a".repeat(64) },
      sufficiency: { status: "sufficient", observationCount: 6, minimumRequired: 3 },
      evidence: { cadenceEvidence: "monthly" },
      computedAt: new Date("2026-08-10T00:00:00.000Z")
    };
    await testDb.db.insert(detectedRecurringStreams).values([
      {
        ...streamBase,
        logicalKey: "salary",
        fingerprint: "fp-salary",
        counterpartyKey: "acme payroll",
        transactionType: "income",
        medianAmountMinor: 10_000_000,
        nextExpectedDate: "2026-09-01"
      },
      {
        ...streamBase,
        logicalKey: "rent",
        fingerprint: "fp-rent",
        counterpartyKey: "landlord",
        transactionType: "expense",
        medianAmountMinor: 3_000_000,
        nextExpectedDate: "2026-08-20"
      },
      {
        // Another tenant's stream must never leak into USER_A's schedule.
        ...streamBase,
        userId: USER_B,
        logicalKey: "foreign",
        fingerprint: "fp-foreign",
        counterpartyKey: "foreign",
        transactionType: "expense",
        medianAmountMinor: 1_000_000,
        nextExpectedDate: "2026-08-21"
      }
    ]);
    await testDb.db.insert(creditCardBills).values({
      userId: USER_A,
      accountId: card.id,
      cycleStart: new Date("2026-07-01T00:00:00.000Z"),
      cycleEnd: new Date("2026-07-31T00:00:00.000Z"),
      dueDate: new Date("2026-08-25T00:00:00.000Z"),
      amountDueMinor: 1_200_000,
      createdAt: AS_OF,
      updatedAt: AS_OF
    });

    repository = new ForecastingRepository(testDb.db);
    service = new ForecastingService(repository);
  }, 60_000);

  afterAll(async () => {
    await testDb.teardown();
  });

  it("persists one snapshot per horizon and serves a schema-valid overview", async () => {
    const snapshots = await service.computeUser(USER_A, AS_OF);
    expect(snapshots.map((snapshot) => snapshot.horizonDays)).toEqual([30, 60, 90]);
    expect(snapshots[0]?.assumptions).toMatchObject({
      liquidBalanceMinor: 5_000_000,
      knownRecurringInflowMinor: 10_000_000,
      knownRecurringOutflowMinor: 3_000_000,
      creditCardBillsDueMinor: 1_200_000
    });

    // Retrying the same run is idempotent on the snapshot retry key.
    await service.computeUser(USER_A, AS_OF);
    expect(await repository.findHistory(USER_A, 30, 30)).toHaveLength(1);

    const overview = await service.getOverview(USER_A, 30);
    expect(CashflowForecastOverviewSchema.safeParse(overview).success).toBe(true);
    if (overview.status !== "ready") throw new Error("expected ready overview");
    expect(overview.horizons.map((horizon) => horizon.available)).toEqual([true, true, true]);
    expect(overview.events.map((event) => [event.date, event.label, event.amountMinor])).toEqual([
      ["2026-08-20", "Landlord", 3_000_000],
      ["2026-08-25", "Regalia bill", 1_200_000],
      ["2026-09-01", "Acme Payroll", 10_000_000]
    ]);
    expect(overview.summary.scheduleDriftMinor).toBe(0);
    expect(overview.summary.projectedEndMinor).toBe(snapshots[0]?.pointBalanceMinor);
    expect(overview.history).toHaveLength(1);

    const ninety = await service.getOverview(USER_A, 90);
    expect(ninety.horizonDays).toBe(90);
    if (ninety.status !== "ready") throw new Error("expected ready overview");
    expect(ninety.path).toHaveLength(91);
  });

  it("keeps tenants isolated: another user sees only their own pending state", async () => {
    const overview = await service.getOverview(USER_B, 30);
    expect(overview.status).toBe("pending");
    expect(await repository.findHistory(USER_B, 30, 30)).toEqual([]);
    const schedule = await repository.findScheduleInputs(USER_A, AS_OF);
    expect(schedule.knownStreams.map((stream) => stream.label).sort()).toEqual([
      "acme payroll",
      "landlord"
    ]);
    await assertLedgerInvariants(testDb.db);
  });
});
