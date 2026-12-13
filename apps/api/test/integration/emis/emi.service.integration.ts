import { randomUUID } from "node:crypto";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { AccountRepository } from "../../../src/accounts/account.repository.js";
import { AssetFundingRepository } from "../../../src/asset-fundings/asset-funding.repository.js";
import { AssetRepository } from "../../../src/assets/asset.repository.js";
import { ValuationRepository } from "../../../src/assets/valuation.repository.js";
import { AuditRepository } from "../../../src/audit/audit.repository.js";
import { CategoryRepository } from "../../../src/categories/category.repository.js";
import { withTxn } from "../../../src/common/db/db-txn.js";
import {
  DuplicateEmiInstallmentError,
  EmiTransactionAlreadyLinkedError,
  EmiTransactionIneligibleError,
  InvalidEmiAccountError
} from "../../../src/common/errors/emi.error.js";
import { EntityNotFoundError } from "../../../src/common/errors/entity-not-found.error.js";
import { IdempotencyPostgresRepository } from "../../../src/common/idempotency/idempotency-postgres.repository.js";
import { IdempotencyPostgresService } from "../../../src/common/idempotency/idempotency-postgres.service.js";
import { EmiMutationService } from "../../../src/emis/emi-mutation.service.js";
import { EmiRepository } from "../../../src/emis/emi.repository.js";
import { EmiService } from "../../../src/emis/emi.service.js";
import { NetWorthService } from "../../../src/net-worth/net-worth.service.js";
import { ReceivableNetWorthReadService } from "../../../src/receivables/receivable-net-worth-read.service.js";
import { ReceivableRepository } from "../../../src/receivables/receivable.repository.js";
import { TransactionRepository } from "../../../src/transactions/transaction.repository.js";
import { TransactionService } from "../../../src/transactions/transaction.service.js";
import { assertLedgerInvariants } from "../support/assert-ledger-invariants.js";
import { createTestDb, insertTestUser } from "../support/postgres-test-db.js";
import type { TestDb } from "../support/postgres-test-db.js";

const NOOP_LOGGER = { log: () => undefined, warn: () => undefined, error: () => undefined };

const USERS = [
  "emi-lifecycle",
  "emi-validation",
  "emi-portfolio-7-plans",
  "emi-concurrency",
  "emi-tenant-a",
  "emi-tenant-b"
];

describe("EmiService (integration)", () => {
  let testDb: TestDb;
  let accounts: AccountRepository;
  let transactionRepository: TransactionRepository;
  let transactionsService: TransactionService;
  let emiService: EmiService;
  let emiMutations: EmiMutationService;
  let netWorthService: NetWorthService;

  beforeAll(async () => {
    testDb = await createTestDb();
    for (const userId of USERS) await insertTestUser(testDb.db, userId);

    accounts = new AccountRepository(testDb.db);
    const audit = new AuditRepository(testDb.db);
    const categories = new CategoryRepository(testDb.db);
    transactionRepository = new TransactionRepository(testDb.db);
    transactionsService = new TransactionService(
      testDb.db,
      accounts,
      categories,
      transactionRepository,
      audit,
      NOOP_LOGGER
    );

    const emiRepo = new EmiRepository(testDb.db);
    emiService = new EmiService(emiRepo, accounts, transactionRepository, audit);
    const idempotency = new IdempotencyPostgresService(
      testDb.db,
      new IdempotencyPostgresRepository(testDb.db)
    );
    emiMutations = new EmiMutationService(emiService, idempotency);

    const assetRepo = new AssetRepository(testDb.db);
    const valuationRepo = new ValuationRepository(testDb.db);
    const fundingRepo = new AssetFundingRepository(testDb.db);
    const receivableRead = new ReceivableNetWorthReadService(new ReceivableRepository(testDb.db));
    netWorthService = new NetWorthService(
      accounts,
      assetRepo,
      valuationRepo,
      fundingRepo,
      receivableRead
    );
  }, 60_000);

  afterEach(async () => {
    await assertLedgerInvariants(testDb.db);
  });

  afterAll(async () => {
    await testDb.teardown();
  });

  async function createCard(
    userId: string,
    name: string,
    openingBalanceMinor = 0
  ): Promise<string> {
    const account = await withTxn(testDb.db, (tx) =>
      accounts.create(userId, { name, type: "credit_card", openingBalanceMinor }, tx)
    );
    return account.id;
  }

  async function postTxn(
    userId: string,
    accountId: string,
    type: "expense" | "income",
    amountMinor: number,
    description: string,
    occurredAt: Date
  ): Promise<string> {
    const created = await transactionsService.create(
      userId,
      { accountId, type, amountMinor, description, occurredAt, tags: [] },
      randomUUID()
    );
    return created.transaction.id;
  }

  it("links posted purchase, conversion credit, and principal+interest installments, then auto-completes and allows unlink", async () => {
    const userId = "emi-lifecycle";
    const cardId = await createCard(userId, "Amazon Pay ICICI");

    // 1. Import posted card transactions first
    const purchaseId = await postTxn(
      userId,
      cardId,
      "expense",
      600_000,
      "AMAZON INDIA ELECTRONICS",
      new Date("2026-01-05T10:00:00.000Z")
    );
    const conversionCreditId = await postTxn(
      userId,
      cardId,
      "income",
      600_000,
      "EMI CONVERSION CREDIT",
      new Date("2026-01-07T10:00:00.000Z")
    );
    const inst1PrincipalId = await postTxn(
      userId,
      cardId,
      "expense",
      300_000,
      "EMI PRINCIPAL 1/2",
      new Date("2026-02-05T10:00:00.000Z")
    );
    const inst1InterestId = await postTxn(
      userId,
      cardId,
      "expense",
      7_500,
      "EMI INTEREST 1/2",
      new Date("2026-02-05T10:00:00.000Z")
    );
    const inst2PrincipalId = await postTxn(
      userId,
      cardId,
      "expense",
      300_000,
      "EMI PRINCIPAL 2/2",
      new Date("2026-03-05T10:00:00.000Z")
    );

    // 2. Create EMI plan and link purchase + conversion credit afterward
    const created = await emiMutations.create(
      userId,
      {
        accountId: cardId,
        name: "Sony Headphones",
        merchantName: "Amazon",
        originalPrincipalMinor: 600_000,
        totalInstallments: 2,
        interestRateBps: 1500,
        startDate: new Date("2026-01-05T00:00:00.000Z"),
        status: "active"
      },
      randomUUID()
    );
    expect(created.result.remainingPrincipalMinor).toBe(600_000);
    expect(created.result.nextExpectedInstallment?.installmentNumber).toBe(1);

    await emiMutations.update(
      userId,
      created.result.id,
      {
        purchaseTransactionId: purchaseId,
        conversionCreditTransactionId: conversionCreditId
      },
      randomUUID()
    );

    // 3. Link first installment (principal + interest entries)
    const afterFirst = await emiMutations.recordInstallment(
      userId,
      created.result.id,
      {
        installmentNumber: 1,
        principalTransactionId: inst1PrincipalId,
        interestTransactionId: inst1InterestId
      },
      randomUUID()
    );
    expect(afterFirst.result.installment.principalMinor).toBe(300_000);
    expect(afterFirst.result.installment.interestMinor).toBe(7_500);
    expect(afterFirst.result.plan.remainingPrincipalMinor).toBe(300_000);
    expect(afterFirst.result.plan.status).toBe("active");
    expect(afterFirst.result.plan.nextExpectedInstallment?.installmentNumber).toBe(2);

    // 4. Link second (final) installment -> auto-completes plan
    const afterSecond = await emiMutations.recordInstallment(
      userId,
      created.result.id,
      {
        installmentNumber: 2,
        principalTransactionId: inst2PrincipalId
      },
      randomUUID()
    );
    expect(afterSecond.result.plan.status).toBe("completed");
    expect(afterSecond.result.plan.remainingPrincipalMinor).toBe(0);
    expect(afterSecond.result.plan.nextExpectedInstallment).toBeNull();

    const detail = await emiService.get(userId, created.result.id);
    expect(detail.purchaseTransaction?.id).toBe(purchaseId);
    expect(detail.conversionCreditTransaction?.id).toBe(conversionCreditId);
    expect(detail.installments).toHaveLength(2);
    expect(detail.installments[0]?.principalTransaction?.id).toBe(inst1PrincipalId);
    expect(detail.installments[0]?.interestTransaction?.id).toBe(inst1InterestId);

    // 5. Unlinking an installment preserves ledger transactions and reactivates the plan
    const secondInstId = afterSecond.result.installment.id;
    const afterUnlink = await emiMutations.deleteInstallment(
      userId,
      created.result.id,
      secondInstId,
      randomUUID()
    );
    expect(afterUnlink.result.status).toBe("active");
    expect(afterUnlink.result.remainingPrincipalMinor).toBe(300_000);

    const stillPosted = await transactionRepository.findById(userId, inst2PrincipalId);
    expect(stillPosted?.status).toBe("posted");
  });

  it("tracks 7 plans and 26 observed installments (5 completed, 2 Amazon Pay ICICI active with ₹3,850.47 remaining) without double-counting net worth", async () => {
    const userId = "emi-portfolio-7-plans";
    const bankId = (
      await withTxn(testDb.db, (tx) =>
        accounts.create(
          userId,
          { name: "HDFC Savings", type: "bank", openingBalanceMinor: 5_000_000 },
          tx
        )
      )
    ).id;
    const amazonCardId = await createCard(userId, "Amazon Pay ICICI", -385_047);
    const otherCardId = await createCard(userId, "HDFC Regalia", 0);

    const netWorthBefore = await netWorthService.get(userId);
    // Bank ₹50,000 + Card -₹3,850.47 = ₹46,149.53 (4,614,953 paise)
    expect(netWorthBefore.netWorthMinor).toBe(5_000_000 - 385_047);

    // 5 completed plans with 4 installments each = 20 observed installments
    for (let p = 1; p <= 5; p += 1) {
      const plan = await emiMutations.create(
        userId,
        {
          accountId: p <= 3 ? amazonCardId : otherCardId,
          name: `Completed Plan ${p}`,
          originalPrincipalMinor: 400_000,
          totalInstallments: 4,
          startDate: new Date("2025-06-01T00:00:00.000Z"),
          status: "active"
        },
        randomUUID()
      );
      for (let i = 1; i <= 4; i += 1) {
        await emiMutations.recordInstallment(
          userId,
          plan.result.id,
          {
            installmentNumber: i,
            billedAt: new Date(`2025-0${i + 5}-10T00:00:00.000Z`),
            principalMinor: 100_000,
            interestMinor: 0
          },
          randomUUID()
        );
      }
    }

    // 2 active Amazon Pay ICICI plans with 3 observed installments each (6 observed -> 26 total)
    // Remaining principal across both: 200_000 + 185_047 = 385_047 paise (₹3,850.47)
    const activePlanA = await emiMutations.create(
      userId,
      {
        accountId: amazonCardId,
        name: "Amazon Pay Active Plan A",
        originalPrincipalMinor: 500_000,
        totalInstallments: 5,
        startDate: new Date("2026-08-01T00:00:00.000Z"),
        status: "active"
      },
      randomUUID()
    );
    for (let i = 1; i <= 3; i += 1) {
      await emiMutations.recordInstallment(
        userId,
        activePlanA.result.id,
        {
          installmentNumber: i,
          billedAt: new Date(
            `2026-0${i + 8}-10T00:00:00.000Z`.replace("010", "10").replace("011", "11")
          ),
          principalMinor: 100_000,
          interestMinor: 1_500
        },
        randomUUID()
      );
    }

    const activePlanB = await emiMutations.create(
      userId,
      {
        accountId: amazonCardId,
        name: "Amazon Pay Active Plan B",
        originalPrincipalMinor: 485_047,
        totalInstallments: 6,
        startDate: new Date("2026-08-01T00:00:00.000Z"),
        status: "active"
      },
      randomUUID()
    );
    for (let i = 1; i <= 3; i += 1) {
      await emiMutations.recordInstallment(
        userId,
        activePlanB.result.id,
        {
          installmentNumber: i,
          billedAt: new Date(
            `2026-0${i + 8}-10T00:00:00.000Z`.replace("010", "10").replace("011", "11")
          ),
          principalMinor: 100_000,
          interestMinor: 1_200
        },
        randomUUID()
      );
    }

    const summary = await emiService.getSummary(userId);
    expect(summary.totalActivePlans).toBe(2);
    expect(summary.totalCompletedPlans).toBe(5);
    expect(summary.totalObservedInstallments).toBe(26);
    expect(summary.totalRemainingPrincipalMinor).toBe(385_047);
    expect(summary.upcomingInstallmentsCount).toBe(2);

    const amazonSummary = summary.byAccount.find((a) => a.accountId === amazonCardId);
    expect(amazonSummary?.remainingPrincipalMinor).toBe(385_047);
    expect(amazonSummary?.cardBalanceMinor).toBe(-385_047);

    // Net Worth MUST remain identical — EMI principal stays within card liability, counted once!
    const netWorthAfter = await netWorthService.get(userId);
    expect(netWorthAfter.netWorthMinor).toBe(netWorthBefore.netWorthMinor);
    expect(bankId).toBeTruthy();
  });

  it("enforces credit-card-only accounts, transaction eligibility, and duplicate link guards", async () => {
    const userId = "emi-validation";
    const bankId = (
      await withTxn(testDb.db, (tx) =>
        accounts.create(userId, { name: "Savings", type: "bank", openingBalanceMinor: 100_000 }, tx)
      )
    ).id;
    const cardId = await createCard(userId, "ICICI Card");
    const otherCardId = await createCard(userId, "Axis Card");

    await expect(
      emiMutations.create(
        userId,
        {
          accountId: bankId,
          name: "Invalid Bank EMI",
          originalPrincipalMinor: 100_000,
          totalInstallments: 3,
          startDate: new Date("2026-01-01T00:00:00.000Z"),
          status: "active"
        },
        randomUUID()
      )
    ).rejects.toThrow(InvalidEmiAccountError);

    const otherCardTxn = await postTxn(
      userId,
      otherCardId,
      "expense",
      50_000,
      "Other card spend",
      new Date("2026-01-02T00:00:00.000Z")
    );

    await expect(
      emiMutations.create(
        userId,
        {
          accountId: cardId,
          name: "Wrong Card Purchase Link",
          originalPrincipalMinor: 50_000,
          totalInstallments: 3,
          startDate: new Date("2026-01-02T00:00:00.000Z"),
          status: "active",
          purchaseTransactionId: otherCardTxn
        },
        randomUUID()
      )
    ).rejects.toThrow(EmiTransactionIneligibleError);

    const cardTxn = await postTxn(
      userId,
      cardId,
      "expense",
      50_000,
      "EMI Principal 1",
      new Date("2026-02-02T00:00:00.000Z")
    );

    const plan = await emiMutations.create(
      userId,
      {
        accountId: cardId,
        name: "Valid Plan",
        originalPrincipalMinor: 150_000,
        totalInstallments: 3,
        startDate: new Date("2026-01-02T00:00:00.000Z"),
        status: "active"
      },
      randomUUID()
    );

    await emiMutations.recordInstallment(
      userId,
      plan.result.id,
      { installmentNumber: 1, principalTransactionId: cardTxn },
      randomUUID()
    );

    // Duplicate installment number
    await expect(
      emiMutations.recordInstallment(
        userId,
        plan.result.id,
        {
          installmentNumber: 1,
          billedAt: new Date("2026-02-03T00:00:00.000Z"),
          principalMinor: 50_000
        },
        randomUUID()
      )
    ).rejects.toThrow(DuplicateEmiInstallmentError);

    // Reusing the same transaction on installment #2
    await expect(
      emiMutations.recordInstallment(
        userId,
        plan.result.id,
        { installmentNumber: 2, principalTransactionId: cardTxn },
        randomUUID()
      )
    ).rejects.toThrow(EmiTransactionAlreadyLinkedError);
  });

  it("handles 5 concurrent identical idempotent create requests with exactly one plan created", async () => {
    const userId = "emi-concurrency";
    const cardId = await createCard(userId, "Concurrent Card");
    const key = randomUUID();
    const payload = {
      accountId: cardId,
      name: "Idempotent Laptop EMI",
      originalPrincipalMinor: 900_000,
      totalInstallments: 9,
      startDate: new Date("2026-01-15T00:00:00.000Z"),
      status: "active" as const
    };

    const results = await Promise.all(
      Array.from({ length: 5 }, () => emiMutations.create(userId, payload, key))
    );

    const uniqueIds = new Set(results.map((r) => r.result.id));
    expect(uniqueIds.size).toBe(1);

    const page = await emiService.list(userId, { limit: 50 });
    expect(page.items).toHaveLength(1);
  });

  it("isolates EMI plans strictly by userId across tenants", async () => {
    const cardA = await createCard("emi-tenant-a", "Tenant A Card");
    const created = await emiMutations.create(
      "emi-tenant-a",
      {
        accountId: cardA,
        name: "Tenant A EMI",
        originalPrincipalMinor: 120_000,
        totalInstallments: 3,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        status: "active"
      },
      randomUUID()
    );

    await expect(emiService.get("emi-tenant-b", created.result.id)).rejects.toThrow(
      EntityNotFoundError
    );
    const listB = await emiService.list("emi-tenant-b", { limit: 50 });
    expect(listB.items).toHaveLength(0);
  });
});
