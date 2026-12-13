import { describe, expect, it } from "vitest";

import {
  CreateEmiInstallmentSchema,
  CreateEmiPlanSchema,
  UpdateEmiInstallmentSchema,
  UpdateEmiPlanSchema
} from "./emi.js";

const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-8222-222222222222";

describe("EMI shared schemas", () => {
  it("validates a minimal EMI plan creation payload", () => {
    const parsed = CreateEmiPlanSchema.parse({
      accountId: UUID_1,
      name: "Amazon Pay ICICI — Headphones",
      originalPrincipalMinor: 120_000,
      totalInstallments: 6,
      startDate: "2026-01-10T00:00:00.000Z"
    });
    expect(parsed.status).toBe("active");
    expect(parsed.originalPrincipalMinor).toBe(120_000);
    expect(parsed.totalInstallments).toBe(6);
  });

  it("rejects non-integer or non-positive principal amounts", () => {
    expect(() =>
      CreateEmiPlanSchema.parse({
        accountId: UUID_1,
        name: "Bad Principal",
        originalPrincipalMinor: 120.5,
        totalInstallments: 6,
        startDate: "2026-01-10T00:00:00.000Z"
      })
    ).toThrow();

    expect(() =>
      CreateEmiPlanSchema.parse({
        accountId: UUID_1,
        name: "Zero Principal",
        originalPrincipalMinor: 0,
        totalInstallments: 6,
        startDate: "2026-01-10T00:00:00.000Z"
      })
    ).toThrow();
  });

  it("requires at least one field on UpdateEmiPlanSchema", () => {
    expect(() => UpdateEmiPlanSchema.parse({})).toThrow();
    const valid = UpdateEmiPlanSchema.parse({ status: "completed" });
    expect(valid.status).toBe("completed");
  });

  it("validates CreateEmiInstallmentSchema linked transactions and rejects identical principal/interest txns", () => {
    const linked = CreateEmiInstallmentSchema.parse({
      installmentNumber: 1,
      principalTransactionId: UUID_1,
      interestTransactionId: UUID_2
    });
    expect(linked.installmentNumber).toBe(1);

    expect(() =>
      CreateEmiInstallmentSchema.parse({
        installmentNumber: 1,
        principalTransactionId: UUID_1,
        interestTransactionId: UUID_1
      })
    ).toThrow();

    expect(() =>
      CreateEmiInstallmentSchema.parse({
        installmentNumber: 1
      })
    ).toThrow();
  });

  it("rejects empty UpdateEmiInstallmentSchema or identical transaction links", () => {
    expect(() => UpdateEmiInstallmentSchema.parse({})).toThrow();
    expect(() =>
      UpdateEmiInstallmentSchema.parse({
        principalTransactionId: UUID_1,
        interestTransactionId: UUID_1
      })
    ).toThrow();
  });
});
