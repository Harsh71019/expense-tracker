import { describe, expect, it } from "vitest";

import { buildSpendingQuotesResponse, SPENDING_QUOTES_CATALOG } from "../spending-quotes.js";

describe("buildSpendingQuotesResponse", () => {
  it("selects a deterministic daily featured quote and returns the full catalog", () => {
    const first = buildSpendingQuotesResponse({
      now: new Date("2026-12-14T06:00:00.000Z"),
      topDrainCategory: "Dining",
      topDrainMinor: 15_000_00,
      savingsRatePct: 12
    });
    const second = buildSpendingQuotesResponse({
      now: new Date("2026-12-14T15:00:00.000Z"),
      topDrainCategory: "Dining",
      topDrainMinor: 15_000_00,
      savingsRatePct: 12
    });

    expect(first.context.dateKey).toBe("2026-12-14");
    expect(first.featured.id).toBe(second.featured.id);
    expect(first.quotes).toHaveLength(SPENDING_QUOTES_CATALOG.length);
    expect(first.quotes[0]?.id).toBe(first.featured.id);
  });

  it("computes 10% top-drain sample cut and 10-year compounded corpus in integer paise", () => {
    const result = buildSpendingQuotesResponse({
      now: new Date("2026-12-14T06:00:00.000Z"),
      topDrainCategory: "Shopping",
      topDrainMinor: 24_000_00,
      savingsRatePct: 30
    });

    expect(result.context.topDrainCategory).toBe("Shopping");
    expect(result.context.sampleMonthlyCutMinor).toBe(2_400_00);
    // 2,400/mo for 120 months at 12% nominal compounded monthly is ~₹5,52,093
    expect(result.context.sampleTenYearCorpusMinor).toBeGreaterThan(50_000_000);
    expect(Number.isSafeInteger(result.context.sampleTenYearCorpusMinor)).toBe(true);
  });

  it("falls back to ₹2,000/month sample cut when top drain is zero", () => {
    const result = buildSpendingQuotesResponse({
      now: new Date("2026-12-14T06:00:00.000Z"),
      topDrainCategory: null,
      topDrainMinor: 0,
      savingsRatePct: null
    });

    expect(result.context.sampleMonthlyCutMinor).toBe(200_000);
    expect(result.context.sampleTenYearCorpusMinor).toBeGreaterThan(200_000 * 120);
  });
});
