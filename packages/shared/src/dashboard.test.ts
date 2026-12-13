import { describe, expect, it } from "vitest";

import { MonthlySpendingSchema, SpendingQuotesResponseSchema } from "./dashboard.js";

describe("MonthlySpendingSchema", () => {
  it("parses month-to-date spending and coerces bucket timestamps", () => {
    const parsed = MonthlySpendingSchema.parse({
      period: "2026-08",
      asOf: "2026-08-03T06:00:00.000Z",
      totalMinor: 12_500,
      daily: [{ date: "2026-07-31T18:30:00.000Z", amountMinor: 12_500 }],
      weekly: [
        {
          startAt: "2026-07-31T18:30:00.000Z",
          endAt: "2026-08-02T18:30:00.000Z",
          amountMinor: 12_500
        }
      ]
    });

    expect(parsed.asOf).toBeInstanceOf(Date);
    expect(parsed.daily[0]?.date).toBeInstanceOf(Date);
    expect(parsed.weekly[0]?.amountMinor).toBe(12_500);
  });

  it("rejects fractional paise values", () => {
    expect(() =>
      MonthlySpendingSchema.parse({
        period: "2026-08",
        asOf: new Date(),
        totalMinor: 10.5,
        daily: [],
        weekly: []
      })
    ).toThrow();
  });

  it("validates spending quotes response contract", () => {
    const parsed = SpendingQuotesResponseSchema.parse({
      featured: {
        id: "buffett-after-saving",
        quote: "Do not save what is left after spending, but spend what is left after saving.",
        author: "Warren Buffett",
        category: "budgeting",
        actionTip: "Transfer your monthly savings on payday before discretionary spending begins.",
        estimatedMonthlyImpactNote: "Protects 15–30% of salary automatically."
      },
      quotes: [
        {
          id: "buffett-after-saving",
          quote: "Do not save what is left after spending, but spend what is left after saving.",
          author: "Warren Buffett",
          category: "budgeting",
          actionTip:
            "Transfer your monthly savings on payday before discretionary spending begins.",
          estimatedMonthlyImpactNote: "Protects 15–30% of salary automatically."
        }
      ],
      context: {
        dateKey: "2026-12-14",
        topDrainCategory: "Dining",
        topDrainMinor: 12_000_00,
        savingsRatePct: 28.5,
        sampleMonthlyCutMinor: 1_200_00,
        sampleTenYearCorpusMinor: 276_046_00
      }
    });

    expect(parsed.featured.author).toBe("Warren Buffett");
    expect(parsed.context.sampleMonthlyCutMinor).toBe(1_200_00);
  });
});
