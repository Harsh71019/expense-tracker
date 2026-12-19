import type { Account, DetectedStreamPage } from "@treasury-ops/shared";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { DetectedStreamReviewPanel } from "./detected-stream-review-panel";

const syntheticAccount: Account = {
  id: "3fa85f64-5717-4562-b3fc-2c963f66aa01",
  userId: "user-1",
  name: "Checking",
  type: "bank",
  currency: "INR",
  openingBalanceMinor: 500_000,
  balanceMinor: 500_000,
  isArchived: false,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z")
};

const syntheticPage: DetectedStreamPage = {
  items: [
    {
      latestRunStatus: "completed",
      review: null,
      stream: {
        id: "3fa85f64-5717-4562-b3fc-2c963f66bb01",
        userId: "user-1",
        logicalKey: "stream:1",
        fingerprint: "v1:stream:1",
        detectorVersion: 1,
        transactionType: "expense",
        counterpartyKey: "netflix",
        cadence: "monthly",
        amountBehavior: "fixed",
        medianAmountMinor: 149_900,
        madAmountMinor: 2_500,
        confidenceBps: 9_200,
        state: "mature",
        nextExpectedDate: "2026-08-01",
        supersedesStreamId: null,
        computedAt: new Date("2026-07-01T00:00:00.000Z"),
        inputWatermark: {
          asOf: new Date("2026-07-01T00:00:00.000Z"),
          latestOccurredAt: new Date("2026-07-01T00:00:00.000Z"),
          latestUpdatedAt: new Date("2026-07-01T00:00:00.000Z"),
          lastTransactionId: null,
          rowCount: 6,
          digest: "synthetic-digest"
        },
        evidence: {
          confidenceBps: 9_200,
          medianAmountMinor: 149_900,
          madAmountMinor: 2_500,
          intervalMedianDays: 30,
          intervalMadDays: 1,
          memberCount: 6,
          observationSpanDays: 180,
          normalizerVersion: 1,
          scoringPolicyVersion: 1,
          cadenceScore: {
            coverageBps: 10_000,
            dateStabilityBps: 9_600,
            amountStabilityBps: 9_800,
            textStabilityBps: 10_000,
            missPenaltyBps: 0,
            cadenceMarginBps: 2_000,
            expectedSlotCount: 6,
            matchedSlotCount: 6,
            recentMissCount: 0
          }
        },
        sufficiency: {
          status: "sufficient",
          observationCount: 6,
          minimumRequired: 3
        }
      }
    }
  ],
  nextCursor: null
};

afterEach(() => {
  window.localStorage.clear();
});

describe("DetectedStreamReviewPanel", () => {
  it("masks suggestion median amount and variation in privacy mode", () => {
    window.localStorage.setItem("treasury-ops-privacy-mode", "true");
    render(
      <PrivacyProvider>
        <DetectedStreamReviewPanel initialPage={syntheticPage} accounts={[syntheticAccount]} />
      </PrivacyProvider>
    );

    const section = screen.getByRole("region", { name: "Detected recurring streams" });
    expect(section.textContent).not.toContain("1,499.00");
    expect(section.textContent).not.toContain("25.00");
    expect(section.textContent).toContain("₹ ••••••");
  });
});
