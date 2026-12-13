import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SpendingQuotesResponse } from "@treasury-ops/shared";
import { describe, expect, it } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { SpendingQuotesPanel } from "./spending-quotes-panel";

const SAMPLE_QUOTES: SpendingQuotesResponse = {
  featured: {
    id: "q1",
    quote: "Do not save what is left after spending, but spend what is left after saving.",
    author: "Warren Buffett",
    category: "budgeting",
    actionTip: "Transfer your monthly savings on payday before discretionary spending starts.",
    estimatedMonthlyImpactNote: "Locks in 20–35% of net salary automatically."
  },
  quotes: [
    {
      id: "q1",
      quote: "Do not save what is left after spending, but spend what is left after saving.",
      author: "Warren Buffett",
      category: "budgeting",
      actionTip: "Transfer your monthly savings on payday before discretionary spending starts.",
      estimatedMonthlyImpactNote: "Locks in 20–35% of net salary automatically."
    },
    {
      id: "q2",
      quote: "Beware of little expenses; a small leak will sink a great ship.",
      author: "Benjamin Franklin",
      category: "impulse_control",
      actionTip: "Audit delivery fees and forgotten auto-renewals every Sunday.",
      estimatedMonthlyImpactNote: "Often recovers ₹2,000–₹6,000 per month."
    }
  ],
  context: {
    dateKey: "2026-12-14",
    topDrainCategory: "Dining",
    topDrainMinor: 12_000_00,
    savingsRatePct: 30,
    sampleMonthlyCutMinor: 1_200_00,
    sampleTenYearCorpusMinor: 27_604_689
  }
};

describe("SpendingQuotesPanel", () => {
  it("renders featured quote, action tip, compounding impact, and cycles through quotes", async () => {
    const user = userEvent.setup();
    render(
      <PrivacyProvider>
        <SpendingQuotesPanel data={SAMPLE_QUOTES} />
      </PrivacyProvider>
    );

    expect(screen.getByText(/Warren Buffett/i)).toBeInTheDocument();
    expect(screen.getByText(/Transfer your monthly savings on payday/i)).toBeInTheDocument();
    expect(screen.getByText(/Dining/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Plan salary/i })).toHaveAttribute(
      "href",
      "/retirement"
    );

    await user.click(screen.getByRole("button", { name: /Next spending quote/i }));
    expect(screen.getByText(/Benjamin Franklin/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Budgeting" }));
    expect(screen.getByText(/Warren Buffett/i)).toBeInTheDocument();
    expect(screen.getByText("1/1")).toBeInTheDocument();
  });
});
