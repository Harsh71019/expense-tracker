import type { INestApplication } from "@nestjs/common";
import {
  AccountSchema,
  AssetSchema,
  AssetMarketLinkSchema,
  AssetFundingMutationResultSchema,
  AssetCurrentPositionSchema,
  AssetPositionEventPageSchema,
  AssetPositionEventSchema,
  MarketLinkedAssetCreationResultSchema,
  BatchCategorizeTransactionsResultSchema,
  BudgetPageSchema,
  CategorySchema,
  CategoryRecommendationResponseSchema,
  CreditCardPaymentResultSchema,
  CreateApiKeyResponseSchema,
  DeclaredDebtPageSchema,
  DeclaredDebtSchema,
  FinancialProfileSchema,
  FinancialProfileStateSchema,
  ImportBatchSchema,
  MonthlyReportSchema,
  PendingTransactionSchema,
  ProblemDetailsSchema,
  ReviewInboxPageSchema,
  ReviewInboxSummarySchema,
  ProtectionSnapshotSchema,
  ProtectionStateSchema,
  SalaryStatisticsSchema,
  SalaryVersionPageSchema,
  SalaryVersionSchema,
  TopSpendingItemSchema,
  TransactionInsightsSchema,
  TransactionSchema,
  ValuationPageSchema,
  GoalFeasibilityReportSchema,
  SafetyBufferPreferenceSchema,
  SafetyBufferStateSchema,
  SafetyBufferVersionPageSchema,
  FinancialDiagnosticSchema,
  EssentialBurnResponseSchema,
  ReserveSourceSchema,
  ReserveSourcePageSchema,
  ReserveSummarySchema,
  SafetyEvaluationSchema,
  NetWorthSchema,
  ReceivableEventPageSchema,
  ReceivableMutationResultSchema,
  ReceivablePageSchema,
  ReceivableSchema,
  RetirementBaselineSchema,
  RetirementSimulateResponseSchema,
  CashflowForecastOverviewSchema,
  CashflowForecastRecomputeResponseSchema,
  ReverseAssetPositionEventResultSchema,
  ReverseAssetFundingResultSchema,
  SpendingQuotesResponseSchema
} from "@treasury-ops/shared";
import { GenericContainer } from "testcontainers";
import type { StartedTestContainer } from "testcontainers";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { toISTMonth } from "../../src/common/time/ist.js";
import { ImportBatchRepository } from "../../src/imports/import-batch.repository.js";
import { OpenApiController } from "../../src/openapi/openapi.controller.js";
import { assertLedgerInvariants } from "../integration/support/assert-ledger-invariants.js";
import { createTestDb } from "../integration/support/postgres-test-db.js";
import type { TestDb } from "../integration/support/postgres-test-db.js";

const PASSWORD = "correct-horse-battery-staple";
const JSON_HEADERS = { "content-type": "application/json" };
const SESSION_A_EMAIL = "e2e-a@example.com";
const SESSION_B_EMAIL = "e2e-b@example.com";

describe("production HTTP composition", () => {
  let app: INestApplication | undefined;
  let testDb: TestDb | undefined;
  let redis: StartedTestContainer | undefined;
  let baseUrl = "";
  let sessionA = "";
  let sessionB = "";

  beforeAll(async () => {
    testDb = await createTestDb();
    redis = await new GenericContainer("redis:8-alpine").withExposedPorts(6379).start();

    process.env.NODE_ENV = "test";
    process.env.API_PORT = "4000";
    process.env.LOG_LEVEL = "fatal";
    process.env.LOG_PRETTY = "false";
    process.env.SERVICE_ROLE = "api";
    process.env.DATABASE_URL = testDb.connectionUri;
    process.env.REDIS_URL = `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`;
    process.env.TRUSTED_ORIGINS = "http://localhost:3000";
    process.env.GIT_SHA = "e2e";
    process.env.BETTER_AUTH_SECRET = "test-secret-long-enough-32-chars-long";
    process.env.BETTER_AUTH_URL = "http://127.0.0.1:4000";
    process.env.AUTH_COOKIE_SECURE = "false";
    process.env.DISABLE_SIGNUP = "false";
    process.env.DISABLE_RATE_LIMITING = "false";

    const { createHttpApp } = await import("../../src/http-app.js");
    app = await createHttpApp();
    await app.listen(0, "127.0.0.1");
    baseUrl = await app.getUrl();

    sessionA = await registerAndSignIn(baseUrl, SESSION_A_EMAIL, "E2E User A");
    sessionB = await registerAndSignIn(baseUrl, SESSION_B_EMAIL, "E2E User B");
  });

  afterEach(async () => {
    await assertLedgerInvariants(nonNullTestDb(testDb).db);
  });

  afterAll(async () => {
    if (app !== undefined) await app.close();
    if (redis !== undefined) await redis.stop();
    if (testDb !== undefined) await testDb.teardown();
  });

  it("serves liveness/readiness and maps unauthenticated failures to RFC 7807", async () => {
    const liveness = await fetch(`${baseUrl}/api/healthz`);
    expect(liveness.status).toBe(200);
    expect(await liveness.json()).toEqual({ status: "ok", sha: "e2e" });

    const readiness = await fetch(`${baseUrl}/api/readyz`);
    expect(readiness.status).toBe(200);
    expect(await readiness.json()).toEqual({ status: "ok", postgres: "ok", redis: "ok" });

    const unauthenticatedMetrics = await fetch(`${baseUrl}/api/v1/metrics`);
    expect(unauthenticatedMetrics.status).toBe(401);

    const unauthenticated = await fetch(`${baseUrl}/api/v1/accounts`);
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.headers.get("content-type")).toContain("application/problem+json");
    expect(await parseResponse(unauthenticated, ProblemDetailsSchema)).toMatchObject({
      status: 401,
      code: "auth.unauthenticated",
      retryable: false
    });

    const malformedJson = await fetch(`${baseUrl}/api/v1/accounts`, {
      method: "POST",
      headers: JSON_HEADERS,
      body: "{not-json"
    });
    expect(malformedJson.status).toBe(400);
    expect(malformedJson.headers.get("content-type")).toContain("application/problem+json");
    expect(await parseResponse(malformedJson, ProblemDetailsSchema)).toMatchObject({
      status: 400,
      code: "common.malformed_request",
      retryable: false
    });

    const oversizedJson = await fetch(`${baseUrl}/api/v1/accounts`, {
      method: "POST",
      headers: JSON_HEADERS,
      body: `{"name":"${"n".repeat(300_000)}"}`
    });
    expect(oversizedJson.status).toBe(413);
    expect(await parseResponse(oversizedJson, ProblemDetailsSchema)).toMatchObject({
      status: 413,
      code: "common.payload_too_large",
      retryable: false
    });

    const metrics = await fetch(`${baseUrl}/api/v1/metrics`, {
      headers: { cookie: sessionA }
    });
    expect(metrics.status).toBe(200);
    expect(metrics.headers.get("content-type")).toContain("text/plain");
    const metricsBody = await metrics.text();
    expect(metricsBody).toContain("treasuryops_queue_jobs");
    expect(metricsBody).toContain("treasuryops_worker_heartbeat_age_seconds");
    expect(metricsBody).toContain("treasuryops_balance_drift_accounts");
    expect(metricsBody).toContain('route="/api/v1/accounts"');
  });

  it("creates once, replays once, and naturally replays a reversal", async () => {
    const account = await createAccount(baseUrl, sessionA, "HTTP ledger");
    const transactionKey = crypto.randomUUID();
    const transactionBody = {
      accountId: account.id,
      type: "expense",
      amountMinor: 12_345,
      occurredAt: "2026-07-28T06:30:00.000Z",
      description: "UPI/DR/TEST MERCHANT/test.merchant@okhdfcbank",
      tags: ["e2e"]
    };

    const createdResponse = await fetch(`${baseUrl}/api/v1/transactions`, {
      method: "POST",
      headers: {
        ...JSON_HEADERS,
        cookie: sessionA,
        "idempotency-key": transactionKey
      },
      body: JSON.stringify(transactionBody)
    });
    expect(createdResponse.status).toBe(201);
    const created = await parseResponse(createdResponse, TransactionSchema);
    expect(created).toMatchObject({
      paymentRail: "upi",
      counterpartyHandle: "test.merchant@okhdfcbank"
    });
    expect(createdResponse.headers.get("location")).toBe(`/api/v1/transactions/${created.id}`);

    const replayResponse = await fetch(`${baseUrl}/api/v1/transactions`, {
      method: "POST",
      headers: {
        ...JSON_HEADERS,
        cookie: sessionA,
        "idempotency-key": transactionKey
      },
      body: JSON.stringify(transactionBody)
    });
    expect(replayResponse.status).toBe(200);
    expect(replayResponse.headers.get("idempotency-replayed")).toBe("true");
    expect((await parseResponse(replayResponse, TransactionSchema)).id).toBe(created.id);

    const reversedResponse = await fetch(`${baseUrl}/api/v1/transactions/${created.id}/reverse`, {
      method: "POST",
      headers: { cookie: sessionA }
    });
    expect(reversedResponse.status).toBe(200);
    const reversed = await parseResponse(reversedResponse, TransactionSchema);
    expect(reversed.paymentRail).toBe("upi");

    const reversalReplay = await fetch(`${baseUrl}/api/v1/transactions/${created.id}/reverse`, {
      method: "POST",
      headers: { cookie: sessionA }
    });
    expect(reversalReplay.status).toBe(200);
    expect(reversalReplay.headers.get("idempotency-replayed")).toBe("true");
    expect((await parseResponse(reversalReplay, TransactionSchema)).id).toBe(reversed.id);

    const insightsResponse = await fetch(`${baseUrl}/api/v1/transactions/insights`, {
      headers: { cookie: sessionA }
    });
    expect(insightsResponse.status).toBe(200);
    expect(
      (await parseResponse(insightsResponse, TransactionInsightsSchema)).lifetimeTransactionCount
    ).toBeGreaterThanOrEqual(2);
  });

  it("rolls child spend up to its parent over HTTP without changing totals or leaking across users", async () => {
    const account = await createAccount(baseUrl, sessionA, "HTTP rollup");
    const post = async (session: string, path: string, body: object): Promise<Response> =>
      fetch(`${baseUrl}/api/v1/${path}`, {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: session, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify(body)
      });
    const createCategory = async (name: string, parentId?: string): Promise<string> => {
      const response = await post(sessionA, "categories", {
        name,
        kind: "expense",
        ...(parentId === undefined ? {} : { parentId })
      });
      expect(response.status).toBe(201);
      return (await parseResponse(response, CategorySchema)).id;
    };
    const parent = await createCategory("Rollup transport");
    const child = await createCategory("Rollup cab", parent);
    const grandchild = await createCategory("Rollup uber", child);
    const occurredAt = new Date().toISOString();
    for (const [categoryId, amountMinor] of [
      [parent, 100],
      [child, 200],
      [grandchild, 400]
    ] as const) {
      const response = await post(sessionA, "transactions", {
        accountId: account.id,
        categoryId,
        type: "expense",
        amountMinor,
        occurredAt,
        description: "Rollup ride",
        tags: []
      });
      expect(response.status).toBe(201);
    }

    const month = toISTMonth(new Date());
    const reportResponse = await fetch(`${baseUrl}/api/v1/reports/monthly/${month}`, {
      headers: { cookie: sessionA }
    });
    expect(reportResponse.status).toBe(200);
    const report = await parseResponse(reportResponse, MonthlyReportSchema);
    const rows = report.consumptionTree.filter((node) =>
      [parent, child, grandchild].includes(node.categoryId ?? "")
    );
    expect(rows.map((node) => [node.name, node.depth, node.totalSpentMinor])).toEqual([
      ["Rollup transport", 0, 700],
      ["Rollup cab", 1, 600],
      ["Rollup uber", 2, 400]
    ]);
    const roots = report.consumptionTree.filter((node) => node.depth === 0);
    expect(roots.reduce((sum, node) => sum + node.totalSpentMinor, 0)).toBe(
      report.totalConsumptionMinor
    );

    const topResponse = await fetch(`${baseUrl}/api/v1/dashboard/top-spending?range=1M&limit=20`, {
      headers: { cookie: sessionA }
    });
    expect(topResponse.status).toBe(200);
    const top = await parseResponse(topResponse, z.array(TopSpendingItemSchema));
    expect(top.find((item) => item.categoryId === parent)).toMatchObject({
      amountMinor: 700,
      directAmountMinor: 100
    });

    const budgetResponse = await fetch(`${baseUrl}/api/v1/budgets/${parent}`, {
      method: "PUT",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ limitMinor: 10_000 })
    });
    expect(budgetResponse.status).toBe(200);
    const budgetsResponse = await fetch(`${baseUrl}/api/v1/budgets`, {
      headers: { cookie: sessionA }
    });
    const budgetPage = await parseResponse(budgetsResponse, BudgetPageSchema);
    expect(budgetPage.items.find((item) => item.category.id === parent)?.spentMinor).toBe(700);

    const filtered = await fetch(
      `${baseUrl}/api/v1/transactions?categoryId=${parent}&includeSubcategories=true`,
      { headers: { cookie: sessionA } }
    );
    const page = await parseResponse(filtered, z.object({ items: z.array(TransactionSchema) }));
    expect(page.items.map((txn) => txn.amountMinor).sort((a, b) => a - b)).toEqual([100, 200, 400]);

    // Another user sees none of it, by id or in their own breakdowns.
    const foreignFilter = await fetch(
      `${baseUrl}/api/v1/transactions?categoryId=${parent}&includeSubcategories=true`,
      { headers: { cookie: sessionB } }
    );
    expect(
      (await parseResponse(foreignFilter, z.object({ items: z.array(TransactionSchema) }))).items
    ).toEqual([]);
    const foreignReport = await fetch(`${baseUrl}/api/v1/reports/monthly/${month}`, {
      headers: { cookie: sessionB }
    });
    const foreign = await parseResponse(foreignReport, MonthlyReportSchema);
    expect(foreign.consumptionTree.some((node) => node.categoryId === parent)).toBe(false);
  });

  it("assigns one category to a selected transaction batch and replays safely", async () => {
    const account = await createAccount(baseUrl, sessionA, "HTTP batch category");
    const categoryResponse = await fetch(`${baseUrl}/api/v1/categories`, {
      method: "POST",
      headers: {
        ...JSON_HEADERS,
        cookie: sessionA,
        "idempotency-key": crypto.randomUUID()
      },
      body: JSON.stringify({ name: "Batch dining", kind: "expense" })
    });
    expect(categoryResponse.status).toBe(201);
    const category = await parseResponse(categoryResponse, CategorySchema);
    const created = await Promise.all(
      ["Batch lunch", "Batch dinner"].map(async (description, index) => {
        const response = await fetch(`${baseUrl}/api/v1/transactions`, {
          method: "POST",
          headers: {
            ...JSON_HEADERS,
            cookie: sessionA,
            "idempotency-key": crypto.randomUUID()
          },
          body: JSON.stringify({
            accountId: account.id,
            type: "expense",
            amountMinor: 1_000 + index,
            occurredAt: `2026-08-0${index + 1}T06:30:00.000Z`,
            description,
            tags: []
          })
        });
        expect(response.status).toBe(201);
        return parseResponse(response, TransactionSchema);
      })
    );
    const body = {
      transactionIds: created.map((transaction) => transaction.id),
      categoryId: category.id
    };
    const key = crypto.randomUUID();

    const assignedResponse = await fetch(`${baseUrl}/api/v1/transactions`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": key },
      body: JSON.stringify(body)
    });
    expect(assignedResponse.status).toBe(200);
    expect(await parseResponse(assignedResponse, BatchCategorizeTransactionsResultSchema)).toEqual({
      ...body,
      updatedCount: 2
    });

    const replayResponse = await fetch(`${baseUrl}/api/v1/transactions`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": key },
      body: JSON.stringify(body)
    });
    expect(replayResponse.status).toBe(200);
    expect(replayResponse.headers.get("idempotency-replayed")).toBe("true");

    for (const transaction of created) {
      const response = await fetch(`${baseUrl}/api/v1/transactions/${transaction.id}`, {
        headers: { cookie: sessionA }
      });
      expect(await parseResponse(response, TransactionSchema)).toMatchObject({
        categoryId: category.id
      });
    }
  });

  it("returns personal category recommendations without persisting or leaking tenancy", async () => {
    const account = await createAccount(baseUrl, sessionA, "HTTP recommendations");
    const categoryResponse = await fetch(`${baseUrl}/api/v1/categories`, {
      method: "POST",
      headers: {
        ...JSON_HEADERS,
        cookie: sessionA,
        "idempotency-key": crypto.randomUUID()
      },
      body: JSON.stringify({ name: "Reco dining", kind: "expense" })
    });
    expect(categoryResponse.status).toBe(201);
    const category = await parseResponse(categoryResponse, CategorySchema);
    for (const [index, description] of ["SWIGGY", "SWIGGY"].entries()) {
      const response = await fetch(`${baseUrl}/api/v1/transactions`, {
        method: "POST",
        headers: {
          ...JSON_HEADERS,
          cookie: sessionA,
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          accountId: account.id,
          categoryId: category.id,
          type: "expense",
          amountMinor: 1_000 + index,
          occurredAt: `2026-08-0${index + 1}T06:30:00.000Z`,
          description,
          tags: []
        })
      });
      expect(response.status).toBe(201);
    }

    const unauthenticated = await fetch(`${baseUrl}/api/v1/category-recommendations/query`, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ type: "expense", occurredAt: "2026-08-22T06:30:00.000Z" })
    });
    expect(unauthenticated.status).toBe(401);

    const queryResponse = await fetch(`${baseUrl}/api/v1/category-recommendations/query`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA },
      body: JSON.stringify({
        type: "expense",
        occurredAt: "2026-08-22T06:30:00.000Z",
        description: "SWIGGY"
      })
    });
    expect(queryResponse.status).toBe(200);
    expect(queryResponse.headers.get("cache-control")).toBe("no-store");
    const body = await parseResponse(queryResponse, CategoryRecommendationResponseSchema);
    expect(body.items.some((item) => item.categoryId === category.id)).toBe(true);

    const otherUser = await fetch(`${baseUrl}/api/v1/category-recommendations/query`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionB },
      body: JSON.stringify({
        type: "expense",
        occurredAt: "2026-08-22T06:30:00.000Z",
        description: "SWIGGY"
      })
    });
    expect(otherUser.status).toBe(200);
    const otherBody = await parseResponse(otherUser, CategoryRecommendationResponseSchema);
    expect(otherBody.items.some((item) => item.categoryId === category.id)).toBe(false);
  });

  it("links an existing debit to a credit card without debiting the bank twice", async () => {
    const bank = await createAccount(baseUrl, sessionA, "CRED source bank");
    const card = await createAccount(baseUrl, sessionA, "CRED target card", "credit_card", -50_000);
    const transactionResponse = await fetch(`${baseUrl}/api/v1/transactions`, {
      method: "POST",
      headers: {
        ...JSON_HEADERS,
        cookie: sessionA,
        "idempotency-key": crypto.randomUUID()
      },
      body: JSON.stringify({
        accountId: bank.id,
        type: "expense",
        amountMinor: 19_990,
        occurredAt: "2026-08-12T06:30:00.000Z",
        description: "CRED credit card bill payment",
        tags: []
      })
    });
    expect(transactionResponse.status).toBe(201);
    const source = await parseResponse(transactionResponse, TransactionSchema);
    const key = crypto.randomUUID();
    const paymentBody = {
      transactionId: source.id,
      creditCardAccountId: card.id
    };

    const paymentResponse = await fetch(`${baseUrl}/api/v1/credit-card-payments`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": key },
      body: JSON.stringify(paymentBody)
    });
    expect(paymentResponse.status).toBe(200);
    const payment = await parseResponse(paymentResponse, CreditCardPaymentResultSchema);
    expect(payment.transfer.fromTransaction.id).toBe(source.id);
    expect(payment.transfer.toTransaction).toMatchObject({
      accountId: card.id,
      type: "income",
      amountMinor: 19_990
    });

    const replayResponse = await fetch(`${baseUrl}/api/v1/credit-card-payments`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": key },
      body: JSON.stringify(paymentBody)
    });
    expect(replayResponse.status).toBe(200);
    expect(replayResponse.headers.get("idempotency-replayed")).toBe("true");
    expect(
      (await parseResponse(replayResponse, CreditCardPaymentResultSchema)).transfer.transferGroupId
    ).toBe(payment.transfer.transferGroupId);

    const accountsResponse = await fetch(`${baseUrl}/api/v1/accounts`, {
      headers: { cookie: sessionA }
    });
    const accountList = await parseResponse(accountsResponse, z.array(AccountSchema));
    expect(accountList.find((account) => account.id === bank.id)?.balanceMinor).toBe(80_010);
    expect(accountList.find((account) => account.id === card.id)?.balanceMinor).toBe(-30_010);
  });

  it("enforces API-key scopes and tenant ownership through the HTTP guard", async () => {
    const foreignAccount = await createAccount(baseUrl, sessionB, "User B private account");
    const crossTenant = await fetch(`${baseUrl}/api/v1/accounts/${foreignAccount.id}/archive`, {
      method: "PATCH",
      headers: { cookie: sessionA, "idempotency-key": crypto.randomUUID() }
    });
    expect(crossTenant.status).toBe(404);

    const keyResponse = await fetch(`${baseUrl}/api/v1/api-keys`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({
        name: "read-only e2e",
        permissions: { accounts: ["read"] }
      })
    });
    expect(keyResponse.status).toBe(201);
    const apiKey = await parseResponse(keyResponse, CreateApiKeyResponseSchema);

    const allowed = await fetch(`${baseUrl}/api/v1/accounts`, {
      headers: { authorization: `Bearer ${apiKey.key}` }
    });
    expect(allowed.status).toBe(200);

    const denied = await fetch(`${baseUrl}/api/v1/transactions`, {
      method: "POST",
      headers: {
        ...JSON_HEADERS,
        authorization: `Bearer ${apiKey.key}`,
        "idempotency-key": crypto.randomUUID()
      },
      body: JSON.stringify({})
    });
    expect(denied.status).toBe(403);
    expect(await parseResponse(denied, ProblemDetailsSchema)).toMatchObject({
      code: "auth.insufficient_scope",
      status: 403
    });
  });

  it("lets a transactions:write API key create pending transactions, but never confirm them", async () => {
    const account = await createAccount(baseUrl, sessionA, "Pending transactions account");
    const keyResponse = await fetch(`${baseUrl}/api/v1/api-keys`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({
        name: "n8n e2e",
        permissions: { transactions: ["write"] }
      })
    });
    expect(keyResponse.status).toBe(201);
    const apiKey = await parseResponse(keyResponse, CreateApiKeyResponseSchema);

    const created = await fetch(`${baseUrl}/api/v1/pending-transactions`, {
      method: "POST",
      headers: {
        ...JSON_HEADERS,
        authorization: `Bearer ${apiKey.key}`,
        "idempotency-key": crypto.randomUUID()
      },
      body: JSON.stringify({
        accountId: account.id,
        type: "expense",
        occurredAt: new Date().toISOString(),
        description: "Anthropic — USD 23.60, INR amount pending"
      })
    });
    expect(created.status).toBe(201);
    const pendingTransaction = await parseResponse(created, PendingTransactionSchema);

    const deniedConfirm = await fetch(
      `${baseUrl}/api/v1/pending-transactions/${pendingTransaction.id}/confirm`,
      {
        method: "POST",
        headers: {
          ...JSON_HEADERS,
          authorization: `Bearer ${apiKey.key}`,
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({ amountMinor: 199_900 })
      }
    );
    expect(deniedConfirm.status).toBe(403);
    expect(await parseResponse(deniedConfirm, ProblemDetailsSchema)).toMatchObject({
      code: "auth.insufficient_scope",
      status: 403
    });

    const confirmed = await fetch(
      `${baseUrl}/api/v1/pending-transactions/${pendingTransaction.id}/confirm`,
      {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ amountMinor: 199_900 })
      }
    );
    expect(confirmed.status).toBe(200);
    expect((await parseResponse(confirmed, PendingTransactionSchema)).status).toBe("confirmed");
  });

  it("accepts multipart CSV upload and durably records the parse workflow", async () => {
    const account = await createAccount(baseUrl, sessionA, "CSV account");
    const form = new FormData();
    form.set(
      "file",
      new Blob(["Date,Description,Amount\n28/07/2026,Coffee,-250.00\n"], {
        type: "text/csv"
      }),
      "statement.csv"
    );
    form.set("accountId", account.id);
    form.set(
      "mapping",
      JSON.stringify({
        date: "Date",
        description: "Description",
        dateFormat: "DD/MM/YYYY",
        amountConvention: "single_signed",
        amount: "Amount"
      })
    );

    const response = await fetch(`${baseUrl}/api/v1/imports`, {
      method: "POST",
      headers: { cookie: sessionA },
      body: form
    });
    expect(response.status).toBe(202);
    const batch = await parseResponse(response, ImportBatchSchema);
    expect(batch.status).toBe("pending_parse");
    expect(response.headers.get("location")).toBe(`/api/v1/imports/${batch.id}`);
    const requestId = response.headers.get("x-request-id");
    expect(requestId).toBeTruthy();

    const payload = await nonNullApp(app)
      .get(ImportBatchRepository)
      .findWorkflowPayload(batch.userId, batch.id);
    expect(payload).toMatchObject({
      accountId: account.id,
      fileContentBase64: expect.any(String)
    });
  });

  it("stores salary and work facts, derives statistics, and keeps history append-only", async () => {
    const setupState = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile`, { headers: { cookie: sessionA } }),
      FinancialProfileStateSchema
    );
    expect(setupState).toMatchObject({
      configured: false,
      profile: null,
      currentSalaryVersion: null,
      suggestedMonthlyWorkMinutes: 9_600
    });

    const notConfigured = await fetch(`${baseUrl}/api/v1/financial-profile/salary-statistics`, {
      headers: { cookie: sessionA }
    });
    expect(notConfigured.status).toBe(422);
    expect(await parseResponse(notConfigured, ProblemDetailsSchema)).toMatchObject({
      code: "financial_profile.not_configured",
      status: 422
    });

    const profileKey = crypto.randomUUID();
    const profileBody = {
      monthlyWorkMinutes: 9_600,
      incomeStability: "stable",
      salaryCreditDay: 1
    };
    const savedProfile = await fetch(`${baseUrl}/api/v1/financial-profile`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": profileKey },
      body: JSON.stringify(profileBody)
    });
    expect(savedProfile.status).toBe(200);
    expect(await parseResponse(savedProfile, FinancialProfileSchema)).toMatchObject({
      monthlyWorkMinutes: 9_600,
      salaryCreditDay: 1,
      expectedAnnualIncrementBps: null,
      incomeStability: "stable"
    });

    const profileReplay = await fetch(`${baseUrl}/api/v1/financial-profile`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": profileKey },
      body: JSON.stringify(profileBody)
    });
    expect(profileReplay.headers.get("idempotency-replayed")).toBe("true");

    const salaryKey = crypto.randomUUID();
    const salaryBody = {
      netMonthlySalaryMinor: 12_50_000,
      annualCtcMinor: 2_40_00_000,
      effectiveFrom: "2026-04-01T00:00:00.000Z"
    };
    const createdSalary = await fetch(`${baseUrl}/api/v1/financial-profile/salary-versions`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": salaryKey },
      body: JSON.stringify(salaryBody)
    });
    expect(createdSalary.status).toBe(201);
    const salary = await parseResponse(createdSalary, SalaryVersionSchema);
    expect(salary.source).toBe("manually_confirmed");

    const salaryReplay = await fetch(`${baseUrl}/api/v1/financial-profile/salary-versions`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": salaryKey },
      body: JSON.stringify(salaryBody)
    });
    expect(salaryReplay.status).toBe(200);
    expect(salaryReplay.headers.get("idempotency-replayed")).toBe("true");
    expect((await parseResponse(salaryReplay, SalaryVersionSchema)).id).toBe(salary.id);

    const duplicateDate = await fetch(`${baseUrl}/api/v1/financial-profile/salary-versions`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ ...salaryBody, netMonthlySalaryMinor: 13_00_000 })
    });
    expect(duplicateDate.status).toBe(409);
    expect(await parseResponse(duplicateDate, ProblemDetailsSchema)).toMatchObject({
      code: "financial_profile.duplicate_effective_date",
      status: 409
    });

    const futureSalary = await fetch(`${baseUrl}/api/v1/financial-profile/salary-versions`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({
        netMonthlySalaryMinor: 20_00_000,
        effectiveFrom: "2099-01-01T00:00:00.000Z"
      })
    });
    expect(futureSalary.status).toBe(201);

    const statistics = await parseResponse(
      await fetch(
        `${baseUrl}/api/v1/financial-profile/salary-statistics?asOf=2026-08-16T00:00:00.000Z`,
        { headers: { cookie: sessionA } }
      ),
      SalaryStatisticsSchema
    );
    expect(statistics).toMatchObject({
      currentNetMonthlySalaryMinor: 12_50_000,
      annualizedNetIncomeMinor: 1_50_00_000,
      netHourlyWageMinor: 7_813,
      eightHourWorkdayEquivalentMinor: 62_500,
      salaryVersionId: salary.id,
      formulaVersion: 1
    });

    const history = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/salary-versions?limit=1`, {
        headers: { cookie: sessionA }
      }),
      SalaryVersionPageSchema
    );
    expect(history.items).toHaveLength(1);
    expect(history.items[0]?.netMonthlySalaryMinor).toBe(20_00_000);
    expect(history.pageInfo.hasMore).toBe(true);

    const nextCursor = history.pageInfo.nextCursor;
    if (nextCursor === null) throw new Error("Expected a salary history cursor.");
    const secondPage = await parseResponse(
      await fetch(
        `${baseUrl}/api/v1/financial-profile/salary-versions?limit=1&cursor=${encodeURIComponent(nextCursor)}`,
        { headers: { cookie: sessionA } }
      ),
      SalaryVersionPageSchema
    );
    expect(secondPage.items[0]?.id).toBe(salary.id);
    expect(secondPage.items[0]?.netMonthlySalaryMinor).toBe(12_50_000);

    const invalidSalary = await fetch(`${baseUrl}/api/v1/financial-profile/salary-versions`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ netMonthlySalaryMinor: 0, effectiveFrom: "2027-04-01T00:00:00.000Z" })
    });
    expect(invalidSalary.status).toBe(422);
    expect(await parseResponse(invalidSalary, ProblemDetailsSchema)).toMatchObject({
      code: "common.validation_failed"
    });
  });

  it("records protection facts as append-only effective-dated snapshots", async () => {
    const initial = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/protection`, {
        headers: { cookie: sessionA }
      }),
      ProtectionStateSchema
    );
    expect(initial).toMatchObject({
      configured: false,
      currentSnapshot: null,
      dataQuality: "unavailable",
      termCover: { state: "not_configured" },
      healthCover: { state: "not_configured" }
    });

    const protectionKey = crypto.randomUUID();
    const protectionBody = {
      effectiveFrom: "2026-04-01T00:00:00.000Z",
      termCoverStatus: "employer_only",
      employerTermCoverMinor: 50_00_000,
      healthCoverStatus: "not_sure",
      dependantCount: 2
    };
    const created = await fetch(`${baseUrl}/api/v1/financial-profile/protection`, {
      method: "PUT",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": protectionKey },
      body: JSON.stringify(protectionBody)
    });
    expect(created.status).toBe(201);
    const snapshot = await parseResponse(created, ProtectionSnapshotSchema);
    expect(snapshot).toMatchObject({
      termCoverStatus: "employer_only",
      employerTermCoverMinor: 50_00_000,
      independentTermCoverMinor: null,
      healthCoverStatus: "not_sure",
      dependantCount: 2
    });

    const replay = await fetch(`${baseUrl}/api/v1/financial-profile/protection`, {
      method: "PUT",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": protectionKey },
      body: JSON.stringify(protectionBody)
    });
    expect(replay.status).toBe(200);
    expect(replay.headers.get("idempotency-replayed")).toBe("true");
    expect((await parseResponse(replay, ProtectionSnapshotSchema)).id).toBe(snapshot.id);

    const duplicateDate = await fetch(`${baseUrl}/api/v1/financial-profile/protection`, {
      method: "PUT",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ ...protectionBody, dependantCount: 3 })
    });
    expect(duplicateDate.status).toBe(409);
    expect(await parseResponse(duplicateDate, ProblemDetailsSchema)).toMatchObject({
      code: "financial_profile.duplicate_protection_effective_date",
      status: 409
    });

    const state = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/protection`, {
        headers: { cookie: sessionA }
      }),
      ProtectionStateSchema
    );
    expect(state).toMatchObject({
      configured: true,
      dataQuality: "limited",
      termCover: { state: "employer_only", hasEmployerCover: true, hasIndependentCover: false },
      healthCover: { state: "unknown" }
    });
    expect(state.limitations).toContain(
      "Term life cover is employer-provided only and may end with your employment."
    );

    const invalidCombination = await fetch(`${baseUrl}/api/v1/financial-profile/protection`, {
      method: "PUT",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({
        effectiveFrom: "2026-05-01T00:00:00.000Z",
        termCoverStatus: "none",
        independentTermCoverMinor: 10_00_000,
        healthCoverStatus: "none",
        dependantCount: 0
      })
    });
    expect(invalidCombination.status).toBe(422);
    expect(await parseResponse(invalidCombination, ProblemDetailsSchema)).toMatchObject({
      code: "common.validation_failed"
    });
  });

  it("declares, lists, links, and resolves debts without touching the ledger", async () => {
    const empty = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/debts`, { headers: { cookie: sessionA } }),
      DeclaredDebtPageSchema
    );
    expect(empty.items).toEqual([]);
    expect(empty.highCost).toMatchObject({ thresholdBps: 1_200, comparison: "greater_than" });

    const debtKey = crypto.randomUUID();
    const debtBody = {
      name: "Amex revolve",
      kind: "credit_card",
      declaredOutstandingMinor: 85_000_00,
      annualRateBps: 4_200
    };
    const createdDebt = await fetch(`${baseUrl}/api/v1/financial-profile/debts`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": debtKey },
      body: JSON.stringify(debtBody)
    });
    expect(createdDebt.status).toBe(201);
    const debt = await parseResponse(createdDebt, DeclaredDebtSchema);
    expect(debt).toMatchObject({
      amountSource: "declared",
      isEstimate: true,
      isHighCost: true,
      outstandingMinor: 85_000_00,
      status: "active"
    });

    const debtReplay = await fetch(`${baseUrl}/api/v1/financial-profile/debts`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": debtKey },
      body: JSON.stringify(debtBody)
    });
    expect(debtReplay.status).toBe(200);
    expect(debtReplay.headers.get("idempotency-replayed")).toBe("true");
    expect((await parseResponse(debtReplay, DeclaredDebtSchema)).id).toBe(debt.id);

    // A loan liability created through the real asset routes backs a linked debt.
    const loan = await parseResponse(
      await fetch(`${baseUrl}/api/v1/assets`, {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          kind: "loan_liability",
          name: "Car loan",
          openedAt: "2026-01-01T00:00:00.000Z",
          openingValueMinor: -4_00_000_00
        })
      }),
      AssetSchema
    );

    const linkedDebt = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/debts`, {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          name: "Car loan",
          kind: "consumer_loan",
          annualRateBps: 900,
          linkedAssetId: loan.id
        })
      }),
      DeclaredDebtSchema
    );
    expect(linkedDebt).toMatchObject({
      amountSource: "linked_asset",
      isEstimate: false,
      isHighCost: false,
      linkedAssetName: "Car loan",
      outstandingMinor: 4_00_000_00,
      declaredOutstandingMinor: null
    });

    const foreignAsset = await parseResponse(
      await fetch(`${baseUrl}/api/v1/assets`, {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionB, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          kind: "loan_liability",
          name: "B's loan",
          openedAt: "2026-01-01T00:00:00.000Z",
          openingValueMinor: -1_00_000_00
        })
      }),
      AssetSchema
    );
    const crossTenantLink = await fetch(`${baseUrl}/api/v1/financial-profile/debts`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({
        name: "Not mine",
        kind: "personal_loan",
        annualRateBps: 1_100,
        linkedAssetId: foreignAsset.id
      })
    });
    expect(crossTenantLink.status).toBe(404);
    expect(await parseResponse(crossTenantLink, ProblemDetailsSchema)).toMatchObject({
      code: "financial_profile.linked_asset_unavailable"
    });

    const page = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/debts?limit=1`, {
        headers: { cookie: sessionA }
      }),
      DeclaredDebtPageSchema
    );
    expect(page.items).toHaveLength(1);
    expect(page.pageInfo.hasMore).toBe(true);
    expect(page.highCost.highCostCount).toBe(1);

    const resolveKey = crypto.randomUUID();
    const resolved = await fetch(`${baseUrl}/api/v1/financial-profile/debts/${debt.id}`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": resolveKey },
      body: JSON.stringify({ status: "resolved" })
    });
    expect(resolved.status).toBe(200);
    expect((await parseResponse(resolved, DeclaredDebtSchema)).status).toBe("resolved");

    const resolveReplay = await fetch(`${baseUrl}/api/v1/financial-profile/debts/${debt.id}`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": resolveKey },
      body: JSON.stringify({ status: "resolved" })
    });
    expect(resolveReplay.headers.get("idempotency-replayed")).toBe("true");

    // The linked asset is untouched by any of the above.
    const assetsAfter = await parseResponse(
      await fetch(`${baseUrl}/api/v1/assets`, { headers: { cookie: sessionA } }),
      z.array(AssetSchema)
    );
    expect(assetsAfter.find((asset) => asset.id === loan.id)).toMatchObject({ isClosed: false });

    const reopen = await fetch(`${baseUrl}/api/v1/financial-profile/debts/${debt.id}`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ name: "Reopened" })
    });
    expect(reopen.status).toBe(409);
    expect(await parseResponse(reopen, ProblemDetailsSchema)).toMatchObject({
      code: "financial_profile.declared_debt_not_editable"
    });
  });

  it("never leaks one user's protection or debt data to another", async () => {
    const foreignProtection = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/protection`, {
        headers: { cookie: sessionB }
      }),
      ProtectionStateSchema
    );
    expect(foreignProtection.configured).toBe(false);
    expect(foreignProtection.currentSnapshot).toBeNull();

    const foreignDebts = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/debts`, { headers: { cookie: sessionB } }),
      DeclaredDebtPageSchema
    );
    expect(foreignDebts.items).toEqual([]);

    const ownDebts = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/debts`, { headers: { cookie: sessionA } }),
      DeclaredDebtPageSchema
    );
    const target = ownDebts.items[0];
    if (target === undefined) throw new Error("Expected user A to own a debt.");

    const foreignPatch = await fetch(`${baseUrl}/api/v1/financial-profile/debts/${target.id}`, {
      method: "PATCH",
      headers: { ...JSON_HEADERS, cookie: sessionB, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ name: "Stolen" })
    });
    expect(foreignPatch.status).toBe(404);

    for (const path of [
      "/api/v1/financial-profile/protection",
      "/api/v1/financial-profile/debts"
    ]) {
      expect((await fetch(`${baseUrl}${path}`)).status).toBe(401);
    }
  });

  it("never leaks one user's salary profile or history to another", async () => {
    const foreignState = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile`, { headers: { cookie: sessionB } }),
      FinancialProfileStateSchema
    );
    expect(foreignState.configured).toBe(false);
    expect(foreignState.currentSalaryVersion).toBeNull();

    const foreignHistory = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-profile/salary-versions`, {
        headers: { cookie: sessionB }
      }),
      SalaryVersionPageSchema
    );
    expect(foreignHistory.items).toHaveLength(0);

    const foreignStatistics = await fetch(`${baseUrl}/api/v1/financial-profile/salary-statistics`, {
      headers: { cookie: sessionB }
    });
    expect(foreignStatistics.status).toBe(422);

    const rawDiagnosticA = await fetch(`${baseUrl}/api/v1/financial-profile/diagnostic`, {
      headers: { cookie: sessionA }
    });
    if (rawDiagnosticA.status !== 200) {
      throw new Error(
        `Diagnostic A failed with ${rawDiagnosticA.status}: ${await rawDiagnosticA.text()}`
      );
    }
    const diagnosticA = await parseResponse(rawDiagnosticA, FinancialDiagnosticSchema);
    expect(diagnosticA.items.length).toBe(12);
    expect(diagnosticA.readyCount).toBeGreaterThanOrEqual(1);

    const rawDiagnosticB = await fetch(`${baseUrl}/api/v1/financial-profile/diagnostic`, {
      headers: { cookie: sessionB }
    });
    if (rawDiagnosticB.status !== 200) {
      throw new Error(
        `Diagnostic B failed with ${rawDiagnosticB.status}: ${await rawDiagnosticB.text()}`
      );
    }
    const diagnosticB = await parseResponse(rawDiagnosticB, FinancialDiagnosticSchema);
    expect(diagnosticB.overallStatus).toBe("setup_required");
    expect(diagnosticB.readyCount).toBeLessThanOrEqual(diagnosticA.readyCount);

    for (const path of [
      "/api/v1/financial-profile",
      "/api/v1/financial-profile/salary-versions",
      "/api/v1/financial-profile/salary-statistics",
      "/api/v1/financial-profile/diagnostic"
    ]) {
      const unauthenticated = await fetch(`${baseUrl}${path}`);
      expect(unauthenticated.status).toBe(401);
    }
  });

  it("serves review inbox and summary endpoints with tenancy boundaries", async () => {
    const syncRes = await fetch(`${baseUrl}/api/v1/review-inbox/sync`, {
      method: "POST",
      headers: { cookie: sessionA }
    });
    expect(syncRes.status).toBe(200);
    const syncJson = await syncRes.json();
    expect(syncJson).toHaveProperty("syncedCount");

    const inboxPage = await parseResponse(
      await fetch(`${baseUrl}/api/v1/review-inbox`, { headers: { cookie: sessionA } }),
      ReviewInboxPageSchema
    );
    expect(inboxPage.items).toBeDefined();

    const summary = await parseResponse(
      await fetch(`${baseUrl}/api/v1/review-inbox/summary`, { headers: { cookie: sessionA } }),
      ReviewInboxSummarySchema
    );
    expect(summary.activeCount).toBeGreaterThanOrEqual(0);

    for (const path of ["/api/v1/review-inbox", "/api/v1/review-inbox/summary"]) {
      const unauthenticated = await fetch(`${baseUrl}${path}`);
      expect(unauthenticated.status).toBe(401);
    }
  });

  it("serves safety buffer and goal feasibility endpoints with tenancy boundaries", async () => {
    // 1. Get initial safety buffer state (fallback)
    const initialState = await parseResponse(
      await fetch(`${baseUrl}/api/v1/safety-buffer`, { headers: { cookie: sessionA } }),
      SafetyBufferStateSchema
    );
    expect(initialState.isFallback).toBe(true);

    // 2. Create a safety buffer version
    const createdPref = await parseResponse(
      await fetch(`${baseUrl}/api/v1/safety-buffer`, {
        method: "POST",
        headers: {
          ...JSON_HEADERS,
          cookie: sessionA,
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({
          mode: "fixed_amount",
          amountMinor: 5_000_000
        })
      }),
      SafetyBufferPreferenceSchema
    );
    expect(createdPref.version).toBe(1);

    // 3. List safety buffer versions
    const versions = await parseResponse(
      await fetch(`${baseUrl}/api/v1/safety-buffer/versions`, { headers: { cookie: sessionA } }),
      SafetyBufferVersionPageSchema
    );
    expect(versions.items).toHaveLength(1);

    // 4. Get goal feasibility report
    const feasibility = await parseResponse(
      await fetch(`${baseUrl}/api/v1/goals/feasibility`, { headers: { cookie: sessionA } }),
      GoalFeasibilityReportSchema
    );
    expect(feasibility.scenarios).toHaveLength(3);

    // Tenant isolation: sessionB should see fallback and 0 versions
    const foreignState = await parseResponse(
      await fetch(`${baseUrl}/api/v1/safety-buffer`, { headers: { cookie: sessionB } }),
      SafetyBufferStateSchema
    );
    expect(foreignState.isFallback).toBe(true);

    const foreignVersions = await parseResponse(
      await fetch(`${baseUrl}/api/v1/safety-buffer/versions`, { headers: { cookie: sessionB } }),
      SafetyBufferVersionPageSchema
    );
    expect(foreignVersions.items).toHaveLength(0);

    for (const path of [
      "/api/v1/safety-buffer",
      "/api/v1/safety-buffer/versions",
      "/api/v1/goals/feasibility"
    ]) {
      const unauthenticated = await fetch(`${baseUrl}${path}`);
      expect(unauthenticated.status).toBe(401);
    }
  });

  it("serves essential burn baseline endpoint with auth and valid schema", async () => {
    const unauthenticated = await fetch(`${baseUrl}/api/v1/financial-safety/essential-burn`);
    expect(unauthenticated.status).toBe(401);

    const authenticated = await fetch(`${baseUrl}/api/v1/financial-safety/essential-burn`, {
      headers: { cookie: sessionA }
    });
    expect(authenticated.status).toBe(200);
    const body = await parseResponse(authenticated, EssentialBurnResponseSchema);
    expect(body.requiredCompleteMonths).toBe(3);
    expect(body.completeMonths).toHaveLength(3);
    expect(body.currentPartialMonth.excludedFromBaseline).toBe(true);
  });

  it("serves emergency reserve source endpoints with idempotency, tenancy, and validation boundaries", async () => {
    const unauthenticated = await Promise.all(
      ["/api/v1/financial-safety/reserve-sources", "/api/v1/financial-safety/reserves"].map(
        (path) => fetch(`${baseUrl}${path}`)
      )
    );
    for (const response of unauthenticated) expect(response.status).toBe(401);

    const account = await createAccount(baseUrl, sessionA, "Reserve Savings", "bank", 500_000);

    // GET reserve-sources includes the unconfigured candidate.
    const initialPage = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-safety/reserve-sources`, {
        headers: { cookie: sessionA }
      }),
      ReserveSourcePageSchema
    );
    const candidate = initialPage.items.find((item) => item.sourceId === account.id);
    expect(candidate?.configuration).toBeNull();
    expect(candidate?.exclusionReason).toBe("not_configured");

    // Invalid source kind / source id are rejected before any write.
    const invalidKind = await fetch(
      `${baseUrl}/api/v1/financial-safety/reserve-sources/not_a_kind/${account.id}`,
      {
        method: "PUT",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ liquidityTier: "instant", isIncluded: true })
      }
    );
    expect(invalidKind.status).toBe(422);

    const invalidId = await fetch(
      `${baseUrl}/api/v1/financial-safety/reserve-sources/account/not-a-uuid`,
      {
        method: "PUT",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ liquidityTier: "instant", isIncluded: true })
      }
    );
    expect(invalidId.status).toBe(422);

    const invalidBody = await fetch(
      `${baseUrl}/api/v1/financial-safety/reserve-sources/account/${account.id}`,
      {
        method: "PUT",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ liquidityTier: "not_a_tier", isIncluded: true })
      }
    );
    expect(invalidBody.status).toBe(422);

    const missingKey = await fetch(
      `${baseUrl}/api/v1/financial-safety/reserve-sources/account/${account.id}`,
      {
        method: "PUT",
        headers: { ...JSON_HEADERS, cookie: sessionA },
        body: JSON.stringify({ liquidityTier: "instant", isIncluded: true })
      }
    );
    expect(missingKey.status).toBe(422);

    // A real PUT classifies the account -- planning metadata only.
    const idempotencyKey = crypto.randomUUID();
    const classifyResponse = await fetch(
      `${baseUrl}/api/v1/financial-safety/reserve-sources/account/${account.id}`,
      {
        method: "PUT",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": idempotencyKey },
        body: JSON.stringify({ liquidityTier: "instant", isIncluded: true })
      }
    );
    expect(classifyResponse.status).toBe(200);
    const classified = ReserveSourceSchema.parse(await classifyResponse.json());
    expect(classified.eligibility).toBe("eligible");
    expect(classified.eligibleMinor).toBe(500_000);

    // Replaying the same Idempotency-Key returns the same result and is flagged.
    const replayResponse = await fetch(
      `${baseUrl}/api/v1/financial-safety/reserve-sources/account/${account.id}`,
      {
        method: "PUT",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": idempotencyKey },
        body: JSON.stringify({ liquidityTier: "instant", isIncluded: true })
      }
    );
    expect(replayResponse.status).toBe(200);
    expect(replayResponse.headers.get("idempotency-replayed")).toBe("true");
    const replayed = ReserveSourceSchema.parse(await replayResponse.json());
    expect(replayed).toEqual(classified);

    // The reserve aggregate reflects the classification.
    const summary = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-safety/reserves`, {
        headers: { cookie: sessionA }
      }),
      ReserveSummarySchema
    );
    expect(summary.instantMinor).toBe(500_000);
    expect(summary.totalEligibleMinor).toBe(500_000);
    expect(summary.configuredSourceCount).toBeGreaterThanOrEqual(1);

    // A credit_card account can never be classified.
    const creditCard = await createAccount(
      baseUrl,
      sessionA,
      "Reserve Credit Card",
      "credit_card",
      0
    );
    const unsupported = await fetch(
      `${baseUrl}/api/v1/financial-safety/reserve-sources/account/${creditCard.id}`,
      {
        method: "PUT",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ liquidityTier: "instant", isIncluded: true })
      }
    );
    expect(unsupported.status).toBe(422);

    // Cross-tenant: sessionB cannot classify sessionA's account, and cannot see it listed.
    const foreignAttempt = await fetch(
      `${baseUrl}/api/v1/financial-safety/reserve-sources/account/${account.id}`,
      {
        method: "PUT",
        headers: { ...JSON_HEADERS, cookie: sessionB, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ liquidityTier: "instant", isIncluded: true })
      }
    );
    expect(foreignAttempt.status).toBe(404);
    const foreignProblem = ProblemDetailsSchema.parse(await foreignAttempt.json());
    expect(foreignProblem.status).toBe(404);

    const foreignPage = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-safety/reserve-sources`, {
        headers: { cookie: sessionB }
      }),
      ReserveSourcePageSchema
    );
    expect(foreignPage.items.some((item) => item.sourceId === account.id)).toBe(false);
  });

  it("serves the safety evaluation and refresh endpoints with idempotency, tenancy, and validation boundaries", async () => {
    const unauthenticatedGet = await fetch(`${baseUrl}/api/v1/financial-safety/evaluation`);
    expect(unauthenticatedGet.status).toBe(401);

    const unauthenticatedRefresh = await fetch(
      `${baseUrl}/api/v1/financial-safety/evaluations/refresh`,
      { method: "POST", headers: JSON_HEADERS }
    );
    expect(unauthenticatedRefresh.status).toBe(401);

    // sessionB has no essential-burn history and no configured reserve source
    // in this suite -- runway must never fake a zero-month result here.
    const coldEvaluation = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-safety/evaluation`, {
        headers: { cookie: sessionB }
      }),
      SafetyEvaluationSchema
    );
    expect(coldEvaluation.evaluationId).toBeNull();
    expect(coldEvaluation.snapshotStatus).toBe("live");
    expect(coldEvaluation.runway.availability).toBe("unavailable");
    expect(coldEvaluation.runway.runwayBasisPoints).toBeNull();
    expect(coldEvaluation.currentStage).toBe("ground_zero");

    const invalidAsOf = await fetch(
      `${baseUrl}/api/v1/financial-safety/evaluation?asOf=not-a-date`,
      { headers: { cookie: sessionB } }
    );
    expect(invalidAsOf.status).toBe(422);

    const missingKeyRefresh = await fetch(
      `${baseUrl}/api/v1/financial-safety/evaluations/refresh`,
      { method: "POST", headers: { ...JSON_HEADERS, cookie: sessionB } }
    );
    expect(missingKeyRefresh.status).toBe(422);

    const invalidKeyRefresh = await fetch(
      `${baseUrl}/api/v1/financial-safety/evaluations/refresh`,
      {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionB, "idempotency-key": "not-a-uuid" }
      }
    );
    expect(invalidKeyRefresh.status).toBe(422);

    // A real refresh persists exactly one immutable snapshot.
    const refreshKey = crypto.randomUUID();
    const refreshResponse = await fetch(`${baseUrl}/api/v1/financial-safety/evaluations/refresh`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionB, "idempotency-key": refreshKey },
      body: JSON.stringify({})
    });
    expect(refreshResponse.status).toBe(201);
    const refreshed = SafetyEvaluationSchema.parse(await refreshResponse.json());
    expect(refreshed.evaluationId).not.toBeNull();
    expect(refreshed.snapshotStatus).toBe("persisted");
    expect(refreshed.runway.availability).toBe("unavailable");

    // Replaying the same Idempotency-Key returns the same persisted evaluation.
    const replayResponse = await fetch(`${baseUrl}/api/v1/financial-safety/evaluations/refresh`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionB, "idempotency-key": refreshKey },
      body: JSON.stringify({})
    });
    expect(replayResponse.status).toBe(200);
    expect(replayResponse.headers.get("idempotency-replayed")).toBe("true");
    const replayed = SafetyEvaluationSchema.parse(await replayResponse.json());
    expect(replayed.evaluationId).toBe(refreshed.evaluationId);

    // A subsequent GET under identical facts finds the persisted snapshot
    // rather than recomputing a live result.
    const followUpGet = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-safety/evaluation`, {
        headers: { cookie: sessionB }
      }),
      SafetyEvaluationSchema
    );
    expect(followUpGet.evaluationId).toBe(refreshed.evaluationId);
    expect(followUpGet.snapshotStatus).toBe("persisted");

    // Cross-tenant: sessionA's own evaluation is never sessionB's snapshot.
    const sessionAEvaluation = await parseResponse(
      await fetch(`${baseUrl}/api/v1/financial-safety/evaluation`, {
        headers: { cookie: sessionA }
      }),
      SafetyEvaluationSchema
    );
    expect(sessionAEvaluation.evaluationId).not.toBe(refreshed.evaluationId);
  });

  it("lends money, settles it in two partial repayments, and conserves net worth throughout", async () => {
    const lenderAccount = await createAccount(
      baseUrl,
      sessionA,
      "Debt Given Lender",
      "bank",
      50_000_00
    );
    const depositAccount = await createAccount(baseUrl, sessionA, "Debt Given Deposits", "bank", 0);

    const netWorthBefore = await parseResponse(
      await fetch(`${baseUrl}/api/v1/net-worth`, { headers: { cookie: sessionA } }),
      NetWorthSchema
    );

    const createResponse = await fetch(`${baseUrl}/api/v1/receivables`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({
        fundingMode: "lend_now",
        counterpartyName: "Rohan",
        principalMinor: 10_000_00,
        accountId: lenderAccount.id,
        openedAt: new Date().toISOString(),
        description: "Lent to Rohan"
      })
    });
    expect(createResponse.status).toBe(201);
    const created = await parseResponse(createResponse, ReceivableMutationResultSchema);
    expect(created.receivable.outstandingMinor).toBe(10_000_00);
    expect(created.receivable.status).toBe("active");

    const netWorthAfterLend = await parseResponse(
      await fetch(`${baseUrl}/api/v1/net-worth`, { headers: { cookie: sessionA } }),
      NetWorthSchema
    );
    expect(netWorthAfterLend.netWorthMinor).toBe(netWorthBefore.netWorthMinor);

    const firstRepayment = await fetch(
      `${baseUrl}/api/v1/receivables/${created.receivable.id}/repayments`,
      {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          captureMode: "receive_now",
          accountId: depositAccount.id,
          amountMinor: 2_500_00,
          occurredAt: new Date().toISOString(),
          description: "Repayment from Rohan"
        })
      }
    );
    expect(firstRepayment.status).toBe(201);
    const afterFirst = await parseResponse(firstRepayment, ReceivableMutationResultSchema);
    expect(afterFirst.receivable.outstandingMinor).toBe(7_500_00);
    expect(afterFirst.receivable.status).toBe("active");

    const secondRepayment = await fetch(
      `${baseUrl}/api/v1/receivables/${created.receivable.id}/repayments`,
      {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          captureMode: "receive_now",
          accountId: depositAccount.id,
          amountMinor: 7_500_00,
          occurredAt: new Date().toISOString(),
          description: "Final repayment from Rohan"
        })
      }
    );
    expect(secondRepayment.status).toBe(201);
    const afterSecond = await parseResponse(secondRepayment, ReceivableMutationResultSchema);
    expect(afterSecond.receivable.outstandingMinor).toBe(0);
    expect(afterSecond.receivable.status).toBe("settled");

    const detail = await parseResponse(
      await fetch(`${baseUrl}/api/v1/receivables/${created.receivable.id}`, {
        headers: { cookie: sessionA }
      }),
      ReceivableSchema
    );
    expect(detail.status).toBe("settled");
    expect(detail.repaymentCount).toBe(2);
    expect(detail.confirmedRepaidMinor).toBe(10_000_00);

    const events = await parseResponse(
      await fetch(`${baseUrl}/api/v1/receivables/${created.receivable.id}/events`, {
        headers: { cookie: sessionA }
      }),
      ReceivableEventPageSchema
    );
    expect(events.items).toHaveLength(3);
    expect(events.items.filter((event) => event.kind === "repayment")).toHaveLength(2);
    expect(events.items.every((event) => !event.isReversed)).toBe(true);

    const netWorthAfterSettle = await parseResponse(
      await fetch(`${baseUrl}/api/v1/net-worth`, { headers: { cookie: sessionA } }),
      NetWorthSchema
    );
    expect(netWorthAfterSettle.netWorthMinor).toBe(netWorthBefore.netWorthMinor);
    expect(
      netWorthAfterSettle.receivables.some((r) => r.receivableId === created.receivable.id)
    ).toBe(false); // settled -> no longer outstanding, so it drops out of the active breakdown.

    // Session B is an authenticated session in this file -- a 401 here would
    // mean the session itself is broken, not that tenancy holds, so it must
    // never see session A's receivable, neither in its own list nor by id.
    const foreignListResponse = await fetch(`${baseUrl}/api/v1/receivables`, {
      headers: { cookie: sessionB }
    });
    expect(foreignListResponse.status).toBe(200);
    const foreignList = await parseResponse(foreignListResponse, ReceivablePageSchema);
    expect(foreignList.items.some((item) => item.id === created.receivable.id)).toBe(false);

    for (const path of [
      `/api/v1/receivables/${created.receivable.id}`,
      `/api/v1/receivables/${created.receivable.id}/events`
    ]) {
      const foreign = await fetch(`${baseUrl}${path}`, { headers: { cookie: sessionB } });
      expect(foreign.status).toBe(404);
    }
  });

  it("serves market links and position events with idempotency and tenant isolation", async () => {
    const asset = await parseResponse(
      await fetch(`${baseUrl}/api/v1/assets`, {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          kind: "investment",
          name: "E2E index fund",
          openedAt: "2026-08-23T00:00:00.000Z",
          openingValueMinor: 10_000
        })
      }),
      AssetSchema
    );
    const linkKey = crypto.randomUUID();
    const linkBody = {
      instrumentType: "mutual_fund",
      provider: "amfi",
      providerInstrumentId: "120503",
      quoteUnit: "fund_unit",
      effectiveFrom: "2026-08-23T00:00:00.000Z"
    };
    const linkResponse = await fetch(`${baseUrl}/api/v1/assets/${asset.id}/market-link`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": linkKey },
      body: JSON.stringify(linkBody)
    });
    expect(linkResponse.status).toBe(201);
    const link = await parseResponse(linkResponse, AssetMarketLinkSchema);
    expect(link.assetId).toBe(asset.id);

    const eventKey = crypto.randomUUID();
    const eventBody = {
      eventType: "opening",
      quantityMicroUnits: 1_000_000,
      occurredAt: "2026-08-23T00:00:00.000Z"
    };
    const eventResponse = await fetch(`${baseUrl}/api/v1/assets/${asset.id}/position-events`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": eventKey },
      body: JSON.stringify(eventBody)
    });
    expect(eventResponse.status).toBe(201);
    const event = await parseResponse(eventResponse, AssetPositionEventSchema);

    const replay = await fetch(`${baseUrl}/api/v1/assets/${asset.id}/position-events`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": eventKey },
      body: JSON.stringify(eventBody)
    });
    expect(replay.status).toBe(200);
    expect(replay.headers.get("idempotency-replayed")).toBe("true");
    expect((await parseResponse(replay, AssetPositionEventSchema)).id).toBe(event.id);

    const reversal = await fetch(
      `${baseUrl}/api/v1/assets/${asset.id}/position-events/${event.id}/reversals`,
      {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() }
      }
    );
    expect(reversal.status).toBe(201);
    expect(
      (await parseResponse(reversal, ReverseAssetPositionEventResultSchema)).reversal
    ).toMatchObject({
      eventType: "reversal",
      reversalOf: event.id
    });

    const events = await parseResponse(
      await fetch(`${baseUrl}/api/v1/assets/${asset.id}/position-events?limit=50`, {
        headers: { cookie: sessionA }
      }),
      AssetPositionEventPageSchema
    );
    expect(events.items).toHaveLength(2);

    const currentPosition = await parseResponse(
      await fetch(`${baseUrl}/api/v1/assets/${asset.id}/position`, {
        headers: { cookie: sessionA }
      }),
      AssetCurrentPositionSchema
    );
    expect(currentPosition).toMatchObject({
      assetId: asset.id,
      quantityMicroUnits: 0,
      eventCount: 2
    });

    for (const path of [
      `/api/v1/assets/${asset.id}/market-link`,
      `/api/v1/assets/${asset.id}/position-events`,
      `/api/v1/assets/${asset.id}/position`
    ]) {
      const foreign = await fetch(`${baseUrl}${path}`, { headers: { cookie: sessionB } });
      expect(foreign.status).toBe(404);
    }
  });

  it("creates a market-linked asset, valuation, active link, and opening position atomically", async () => {
    const key = crypto.randomUUID();
    const body = {
      asset: {
        kind: "investment",
        name: "Atomic E2E index fund",
        openedAt: "2026-08-23T00:00:00.000Z",
        openingValueMinor: 10_000
      },
      marketLink: {
        instrumentType: "mutual_fund",
        provider: "amfi",
        providerInstrumentId: "120503",
        quoteUnit: "fund_unit",
        effectiveFrom: "2026-08-23T00:00:00.000Z"
      },
      openingPosition: {
        eventType: "opening",
        quantityMicroUnits: 1_000_000,
        occurredAt: "2026-08-23T00:00:00.000Z"
      }
    };
    const createdResponse = await fetch(`${baseUrl}/api/v1/assets/market-linked`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": key },
      body: JSON.stringify(body)
    });
    expect(createdResponse.status).toBe(201);
    const created = await parseResponse(createdResponse, MarketLinkedAssetCreationResultSchema);
    expect(createdResponse.headers.get("location")).toBe(`/api/v1/assets/${created.asset.id}`);
    expect(created.marketLink.assetId).toBe(created.asset.id);
    expect(created.openingPosition.assetId).toBe(created.asset.id);

    const replayResponse = await fetch(`${baseUrl}/api/v1/assets/market-linked`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": key },
      body: JSON.stringify(body)
    });
    expect(replayResponse.status).toBe(200);
    expect(replayResponse.headers.get("idempotency-replayed")).toBe("true");
    expect(
      (await parseResponse(replayResponse, MarketLinkedAssetCreationResultSchema)).asset.id
    ).toBe(created.asset.id);

    const [linkResponse, positionsResponse, valuationsResponse] = await Promise.all([
      fetch(`${baseUrl}/api/v1/assets/${created.asset.id}/market-link`, {
        headers: { cookie: sessionA }
      }),
      fetch(`${baseUrl}/api/v1/assets/${created.asset.id}/position-events?limit=50`, {
        headers: { cookie: sessionA }
      }),
      fetch(`${baseUrl}/api/v1/assets/${created.asset.id}/valuations`, {
        headers: { cookie: sessionA }
      })
    ]);
    expect(linkResponse.headers.get("cache-control")).toBe("no-store");
    expect(positionsResponse.headers.get("cache-control")).toBe("no-store");
    expect((await parseResponse(linkResponse, AssetMarketLinkSchema)).id).toBe(
      created.marketLink.id
    );
    expect(
      (await parseResponse(positionsResponse, AssetPositionEventPageSchema)).items
    ).toHaveLength(1);
    expect((await parseResponse(valuationsResponse, ValuationPageSchema)).items).toHaveLength(1);
  });

  it("records and reverses a funding-linked market position atomically", async () => {
    const account = await createAccount(baseUrl, sessionA, "Market funding account");
    const createdAsset = await parseResponse(
      await fetch(`${baseUrl}/api/v1/assets/market-linked`, {
        method: "POST",
        headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          asset: {
            kind: "investment",
            name: "Funding-linked index fund",
            openedAt: "2026-08-23T00:00:00.000Z",
            openingValueMinor: 10_000
          },
          marketLink: {
            instrumentType: "mutual_fund",
            provider: "amfi",
            providerInstrumentId: "120503",
            quoteUnit: "fund_unit",
            effectiveFrom: "2026-08-23T00:00:00.000Z"
          },
          openingPosition: {
            eventType: "opening",
            quantityMicroUnits: 1_000_000,
            occurredAt: "2026-08-23T00:00:00.000Z"
          }
        })
      }),
      MarketLinkedAssetCreationResultSchema
    );
    const fundingKey = crypto.randomUUID();
    const fundingBody = {
      accountId: account.id,
      amountMinor: 5_000,
      occurredAt: "2026-08-24T00:00:00.000Z",
      description: "Fund purchase",
      target: { kind: "existing_asset", assetId: createdAsset.asset.id },
      position: { quantityMicroUnits: 500_000, chargesMinor: 50 }
    };
    const fundingResponses = await Promise.all(
      Array.from({ length: 5 }, () =>
        fetch(`${baseUrl}/api/v1/asset-fundings/investments`, {
          method: "POST",
          headers: { ...JSON_HEADERS, cookie: sessionA, "idempotency-key": fundingKey },
          body: JSON.stringify(fundingBody)
        })
      )
    );
    expect(fundingResponses.filter((response) => response.status === 201)).toHaveLength(1);
    expect(fundingResponses.filter((response) => response.status === 200)).toHaveLength(4);
    const fundingResults = await Promise.all(
      fundingResponses.map((response) => parseResponse(response, AssetFundingMutationResultSchema))
    );
    expect(new Set(fundingResults.map((result) => result.funding.id)).size).toBe(1);
    const [funded] = fundingResults;
    if (funded === undefined) throw new Error("Funding creation did not return a result.");

    const positionsAfterFunding = await parseResponse(
      await fetch(`${baseUrl}/api/v1/assets/${createdAsset.asset.id}/position-events?limit=50`, {
        headers: { cookie: sessionA }
      }),
      AssetPositionEventPageSchema
    );
    expect(positionsAfterFunding.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventType: "purchase",
          assetFundingId: funded.funding.id,
          transactionId: funded.transaction.id,
          grossAmountMinor: 5_000,
          chargesMinor: 50
        })
      ])
    );

    const reversed = await parseResponse(
      await fetch(`${baseUrl}/api/v1/asset-fundings/${funded.funding.id}/reverse`, {
        method: "POST",
        headers: { cookie: sessionA, "idempotency-key": crypto.randomUUID() }
      }),
      ReverseAssetFundingResultSchema
    );
    expect(reversed.original.status).toBe("reversed");

    const positionFetchResponse = await fetch(
      `${baseUrl}/api/v1/assets/${createdAsset.asset.id}/position`,
      {
        headers: { cookie: sessionA }
      }
    );
    expect(positionFetchResponse.headers.get("cache-control")).toBe("no-store");
    const currentPosition = await parseResponse(positionFetchResponse, AssetCurrentPositionSchema);
    expect(currentPosition.quantityMicroUnits).toBe(1_000_000);
  });

  it("serves dashboard spending quotes and retirement baseline/simulation endpoints", async () => {
    const quotesResponse = await fetch(`${baseUrl}/api/v1/dashboard/spending-quotes`, {
      headers: { cookie: sessionA }
    });
    expect(quotesResponse.status).toBe(200);
    const quotes = await parseResponse(quotesResponse, SpendingQuotesResponseSchema);
    expect(quotes.quotes.length).toBeGreaterThanOrEqual(5);
    expect(quotes.context.sampleMonthlyCutMinor).toBeGreaterThan(0);

    const baselineResponse = await fetch(`${baseUrl}/api/v1/retirement/baseline`, {
      headers: { cookie: sessionA }
    });
    expect(baselineResponse.status).toBe(200);
    expect(baselineResponse.headers.get("cache-control")).toBe("no-store");
    const baseline = await parseResponse(baselineResponse, RetirementBaselineSchema);
    expect(baseline.presets.length).toBeGreaterThanOrEqual(3);

    // Session B baseline remains isolated from session A's accounts/assets
    const baselineBResponse = await fetch(`${baseUrl}/api/v1/retirement/baseline`, {
      headers: { cookie: sessionB }
    });
    expect(baselineBResponse.status).toBe(200);
    const baselineB = await parseResponse(baselineBResponse, RetirementBaselineSchema);
    expect(baselineB.currentInvestedCorpusMinor).toBe(0);

    const simulateResponse = await fetch(`${baseUrl}/api/v1/retirement/simulate`, {
      method: "POST",
      headers: { ...JSON_HEADERS, cookie: sessionA },
      body: JSON.stringify({
        netMonthlySalaryMinor: 150_000_00,
        monthlySavingsMinor: 45_000_00,
        currentCorpusMinor: 500_000_00,
        horizonYears: 20,
        expectedReturnBps: 1_200,
        inflationBps: 600,
        annualStepUpBps: 500,
        passiveYieldBps: 400,
        targetMonthlyExpenseMinor: 50_000_00,
        customMilestones: [
          {
            id: "e2e-pc",
            name: "Custom RTX PC",
            category: "tech",
            priceMinor: 25_000_000
          }
        ]
      })
    });
    expect(simulateResponse.status).toBe(200);
    expect(simulateResponse.headers.get("cache-control")).toBe("no-store");
    const simulation = await parseResponse(simulateResponse, RetirementSimulateResponseSchema);
    expect(simulation.yearlySeries).toHaveLength(20);
    expect(simulation.savingsRateMatrix.length).toBe(6);
    expect(simulation.milestones.some((item) => item.id === "e2e-pc" && item.isCustom)).toBe(true);
    expect(simulation.purchasingPowerSummary).toHaveLength(3);
    expect(simulation.summary.finalCorpusNominalMinor).toBeGreaterThan(
      simulation.summary.totalContributedMinor
    );
    expect(simulation.summary.monthlyPassiveIncomeNominalMinor).toBeGreaterThan(0);
  });

  it("serves the cash-flow forecast overview and queues idempotent recomputes", async () => {
    const overviewResponse = await fetch(
      `${baseUrl}/api/v1/insights/cash-flow-forecast/overview?days=60`,
      { headers: { cookie: sessionA } }
    );
    expect(overviewResponse.status).toBe(200);
    const overview = await parseResponse(overviewResponse, CashflowForecastOverviewSchema);
    // The HTTP role never computes snapshots inline; until the worker runs it is pending.
    expect(overview.status).toBe("pending");
    expect(overview.horizons.map((horizon) => horizon.horizonDays)).toEqual([30, 60, 90]);

    const invalidHorizon = await fetch(
      `${baseUrl}/api/v1/insights/cash-flow-forecast/overview?days=45`,
      { headers: { cookie: sessionA } }
    );
    expect(invalidHorizon.status).toBe(422);
    expect(invalidHorizon.headers.get("content-type")).toContain("application/problem+json");

    const missingKey = await fetch(`${baseUrl}/api/v1/insights/cash-flow-forecast/recompute`, {
      method: "POST",
      headers: { cookie: sessionA }
    });
    expect(missingKey.status).toBe(422);

    const idempotencyKey = crypto.randomUUID();
    for (const session of [sessionA, sessionA, sessionB]) {
      const recompute = await fetch(`${baseUrl}/api/v1/insights/cash-flow-forecast/recompute`, {
        method: "POST",
        headers: { cookie: session, "Idempotency-Key": idempotencyKey }
      });
      expect(recompute.status).toBe(202);
      const ack = await parseResponse(recompute, CashflowForecastRecomputeResponseSchema);
      expect(ack.status).toBe("queued");
    }
  });

  it("automatically probes every secured OpenAPI operation for an auth boundary", async () => {
    const spec = new OpenApiController().getSpec();
    const securedOperations = Object.entries(spec.paths ?? {}).flatMap(([path, pathItem]) =>
      Object.entries(pathItem)
        .filter(([method, operation]) => isHttpMethod(method) && hasSecurity(operation))
        .map(([method]) => ({ method, path }))
    );
    expect(securedOperations.length).toBeGreaterThan(30);
    expect(securedOperations).toEqual(
      expect.arrayContaining([
        { method: "get", path: "/v1/financial-profile" },
        { method: "patch", path: "/v1/financial-profile" },
        { method: "get", path: "/v1/financial-profile/salary-versions" },
        { method: "post", path: "/v1/financial-profile/salary-versions" },
        { method: "get", path: "/v1/financial-profile/salary-statistics" },
        { method: "get", path: "/v1/financial-profile/protection" },
        { method: "put", path: "/v1/financial-profile/protection" },
        { method: "get", path: "/v1/financial-profile/debts" },
        { method: "post", path: "/v1/financial-profile/debts" },
        { method: "patch", path: "/v1/financial-profile/debts/{debtId}" },
        { method: "post", path: "/v1/category-recommendations/query" },
        { method: "get", path: "/v1/dashboard/spending-quotes" },
        { method: "get", path: "/v1/retirement/baseline" },
        { method: "post", path: "/v1/retirement/simulate" },
        { method: "get", path: "/v1/insights/cash-flow-forecast/overview" },
        { method: "post", path: "/v1/insights/cash-flow-forecast/recompute" }
      ])
    );

    for (const operation of securedOperations) {
      const method = operation.method.toUpperCase();
      const response = await fetch(`${baseUrl}/api${materializePath(operation.path)}`, {
        method,
        headers: JSON_HEADERS,
        ...(method === "GET" || method === "HEAD" ? {} : { body: "{}" })
      });
      expect(
        response.status,
        `${operation.method.toUpperCase()} ${operation.path} bypassed authentication`
      ).toBe(401);
    }
  });
});

async function registerAndSignIn(baseUrl: string, email: string, name: string): Promise<string> {
  const signup = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ name, email, password: PASSWORD, rememberMe: false })
  });
  if (!signup.ok) {
    throw new Error(`Sign-up failed with ${signup.status}: ${await signup.text()}`);
  }

  const signin = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ email, password: PASSWORD, rememberMe: false })
  });
  if (!signin.ok) {
    throw new Error(`Sign-in failed with ${signin.status}: ${await signin.text()}`);
  }

  const cookies = signin.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .filter((value): value is string => value !== undefined);
  if (cookies.length === 0) throw new Error("Sign-in response did not set a session cookie.");
  return cookies.join("; ");
}

async function createAccount(
  baseUrl: string,
  cookie: string,
  name: string,
  type: z.infer<typeof AccountSchema>["type"] = "bank",
  openingBalanceMinor = 100_000
): Promise<z.infer<typeof AccountSchema>> {
  const response = await fetch(`${baseUrl}/api/v1/accounts`, {
    method: "POST",
    headers: {
      ...JSON_HEADERS,
      cookie,
      "idempotency-key": crypto.randomUUID()
    },
    body: JSON.stringify({ name, type, openingBalanceMinor })
  });
  if (response.status !== 201) {
    throw new Error(`Account creation failed with ${response.status}: ${await response.text()}`);
  }
  return parseResponse(response, AccountSchema);
}

async function parseResponse<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  const value: unknown = await response.json();
  return schema.parse(value);
}

function hasSecurity(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "security" in value &&
    Array.isArray(value.security) &&
    value.security.length > 0
  );
}

function isHttpMethod(value: string): boolean {
  return ["get", "post", "put", "patch", "delete", "options", "head"].includes(value);
}

function materializePath(path: string): string {
  return path.replaceAll(/\{[^}]+\}/g, "00000000-0000-4000-8000-000000000000");
}

function nonNullApp(app: INestApplication | undefined): INestApplication {
  if (app === undefined) throw new Error("HTTP app is not ready.");
  return app;
}

function nonNullTestDb(testDb: TestDb | undefined): TestDb {
  if (testDb === undefined) throw new Error("Test database is not ready.");
  return testDb;
}
