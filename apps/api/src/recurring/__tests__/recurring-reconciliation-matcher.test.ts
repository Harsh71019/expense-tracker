import { describe, expect, it } from "vitest";

import {
  matchIncomingTransaction,
  type RecurringCandidate
} from "../recurring-reconciliation-matcher.js";

const ACCOUNT_ID = "3fa85f64-5717-4562-b3fc-2c963f66beef";
const OTHER_ACCOUNT_ID = "4fa85f64-5717-4562-b3fc-2c963f66beef";
const RULE_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_RULE_ID = "22222222-2222-4222-8222-222222222222";

function candidate(overrides: Partial<RecurringCandidate> = {}): RecurringCandidate {
  return {
    transactionId: "33333333-3333-4333-8333-333333333333",
    ruleId: RULE_ID,
    accountId: ACCOUNT_ID,
    type: "expense",
    amountMinor: 200_000,
    occurredAt: new Date("2026-08-01T00:00:00.000Z"),
    templateDescription: "Recurring charge",
    ...overrides
  };
}

describe("matchIncomingTransaction", () => {
  it("keeps an amount-only match for review when the counterparties conflict", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 200_000,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "Bank debit"
      },
      [candidate()]
    );
    expect(result).toEqual({
      outcome: "ambiguous",
      candidateTransactionIds: ["33333333-3333-4333-8333-333333333333"]
    });
  });

  it("tolerates a few days of posting delay within the window", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 200_000,
        occurredAt: new Date("2026-08-03T00:00:00.000Z"),
        description: "Bank debit"
      },
      [candidate({ occurredAt: new Date("2026-08-01T00:00:00.000Z") })]
    );
    expect(result.outcome).toBe("ambiguous");
  });

  it("flags two equally-good same-amount candidates as ambiguous", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 200_000,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "Bank debit"
      },
      [
        candidate({ transactionId: "33333333-3333-4333-8333-333333333333", ruleId: RULE_ID }),
        candidate({ transactionId: "44444444-4444-4444-8444-444444444444", ruleId: OTHER_RULE_ID })
      ]
    );
    expect(result).toEqual({
      outcome: "ambiguous",
      candidateTransactionIds: [
        "33333333-3333-4333-8333-333333333333",
        "44444444-4444-4444-8444-444444444444"
      ]
    });
  });

  it("flags a same-account, in-window candidate with a different amount as amount_mismatch", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 250_000,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "Bank debit"
      },
      [candidate({ amountMinor: 200_000 })]
    );
    expect(result).toEqual({
      outcome: "amount_mismatch",
      candidateTransactionIds: ["33333333-3333-4333-8333-333333333333"]
    });
  });

  it("ignores a candidate on a different account", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 200_000,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "Bank debit"
      },
      [candidate({ accountId: OTHER_ACCOUNT_ID })]
    );
    expect(result).toEqual({ outcome: "no_match" });
  });

  it("ignores a candidate of the wrong transaction type", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "income",
        amountMinor: 200_000,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "Bank debit"
      },
      [candidate({ type: "expense" })]
    );
    expect(result).toEqual({ outcome: "no_match" });
  });

  it("ignores a candidate outside the reconciliation window", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 200_000,
        occurredAt: new Date("2026-08-10T00:00:00.000Z"),
        description: "Bank debit"
      },
      [candidate({ occurredAt: new Date("2026-08-01T00:00:00.000Z") })]
    );
    expect(result).toEqual({ outcome: "no_match" });
  });

  it("returns no_match for an empty candidate list", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 200_000,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "Bank debit"
      },
      []
    );
    expect(result).toEqual({ outcome: "no_match" });
  });

  it("auto-matches via a shared mandate reference token even when the amount changed", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 249_900,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "CARD/EMANDATE/Anthropic/mandate:YIcCmzpAfi"
      },
      [candidate({ amountMinor: 199_900, templateDescription: "Anthropic (mandate:YIcCmzpAfi)" })]
    );
    expect(result).toEqual({
      outcome: "auto_matched",
      recurringTransactionId: "33333333-3333-4333-8333-333333333333",
      recurringRuleId: RULE_ID
    });
  });

  it("auto-matches the HDFC paid-email merchant to a normalized recurring description", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 199_900,
        occurredAt: new Date("2026-08-12T12:30:00.000Z"),
        description: "CARD/DR/EMANDATE/OpenAILLC/mandate:testMandate123"
      },
      [
        candidate({
          amountMinor: 199_900,
          occurredAt: new Date("2026-08-12T00:00:00.000Z"),
          templateDescription: "OpenAI"
        })
      ]
    );

    expect(result).toEqual({
      outcome: "auto_matched",
      recurringTransactionId: "33333333-3333-4333-8333-333333333333",
      recurringRuleId: RULE_ID
    });
  });

  it("uses the HDFC merchant to disambiguate two equal subscription amounts", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 199_900,
        occurredAt: new Date("2026-08-12T12:30:00.000Z"),
        description: "CARD/DR/EMANDATE/OpenAILLC/mandate:testMandate123"
      },
      [
        candidate({
          amountMinor: 199_900,
          occurredAt: new Date("2026-08-12T00:00:00.000Z"),
          templateDescription: "OpenAI"
        }),
        candidate({
          transactionId: "44444444-4444-4444-8444-444444444444",
          ruleId: OTHER_RULE_ID,
          amountMinor: 199_900,
          occurredAt: new Date("2026-08-12T00:00:00.000Z"),
          templateDescription: "YouTube Premium"
        })
      ]
    );

    expect(result).toEqual({
      outcome: "auto_matched",
      recurringTransactionId: "33333333-3333-4333-8333-333333333333",
      recurringRuleId: RULE_ID
    });
  });

  it("does not treat a shared generic subscription word as merchant identity", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 199_900,
        occurredAt: new Date("2026-08-12T12:30:00.000Z"),
        description: "CARD/DR/EMANDATE/Different Merchant/subscription"
      },
      [
        candidate({
          amountMinor: 199_900,
          occurredAt: new Date("2026-08-12T00:00:00.000Z"),
          templateDescription: "Netflix subscription"
        })
      ]
    );

    expect(result).toEqual({
      outcome: "ambiguous",
      candidateTransactionIds: ["33333333-3333-4333-8333-333333333333"]
    });
  });

  it("does not let a matching mandate reference bypass the occurrence window", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 199_900,
        occurredAt: new Date("2026-08-12T00:00:00.000Z"),
        description: "CARD/DR/EMANDATE/OpenAI/mandate:testMandate123"
      },
      [
        candidate({
          amountMinor: 199_900,
          occurredAt: new Date("2026-07-12T00:00:00.000Z"),
          templateDescription: "OpenAI mandate:testMandate123"
        })
      ]
    );

    expect(result).toEqual({ outcome: "no_match" });
  });

  it("flags two candidates sharing the same mandate reference token as ambiguous", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 249_900,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "CARD/EMANDATE/Anthropic/mandate:YIcCmzpAfi"
      },
      [
        candidate({
          transactionId: "33333333-3333-4333-8333-333333333333",
          ruleId: RULE_ID,
          templateDescription: "Anthropic (mandate:YIcCmzpAfi)"
        }),
        candidate({
          transactionId: "44444444-4444-4444-8444-444444444444",
          ruleId: OTHER_RULE_ID,
          templateDescription: "Duplicate rule (mandate:YIcCmzpAfi)"
        })
      ]
    );
    expect(result).toEqual({
      outcome: "ambiguous",
      candidateTransactionIds: [
        "33333333-3333-4333-8333-333333333333",
        "44444444-4444-4444-8444-444444444444"
      ]
    });
  });

  it("keeps amount/window evidence for review when descriptions share no reference token", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 200_000,
        occurredAt: new Date("2026-08-01T00:00:00.000Z"),
        description: "CARD/EMANDATE/Anthropic/mandate:YIcCmzpAfi"
      },
      [candidate({ amountMinor: 200_000, templateDescription: "Netflix (mandate:XYp7DcGXwW)" })]
    );
    expect(result).toEqual({
      outcome: "ambiguous",
      candidateTransactionIds: ["33333333-3333-4333-8333-333333333333"]
    });
  });

  it("auto-matches USD/FX-varying subscriptions via shared distinctive merchant token within 15%", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 224_371,
        occurredAt: new Date("2026-10-17T00:00:00.000Z"),
        description: "CARD/DR/ANTHROPIC* CLAUDE SUB"
      },
      [
        candidate({
          amountMinor: 200_000,
          occurredAt: new Date("2026-10-16T00:00:00.000Z"),
          templateDescription: "Claude AI"
        })
      ]
    );
    expect(result).toEqual({
      outcome: "auto_matched",
      recurringTransactionId: "33333333-3333-4333-8333-333333333333",
      recurringRuleId: RULE_ID
    });
  });

  it("flags strong merchant match outside 15% tolerance as amount_mismatch for review", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 300_000,
        occurredAt: new Date("2026-10-17T00:00:00.000Z"),
        description: "CARD/DR/ANTHROPIC* CLAUDE SUB"
      },
      [
        candidate({
          amountMinor: 200_000,
          occurredAt: new Date("2026-10-16T00:00:00.000Z"),
          templateDescription: "Claude AI"
        })
      ]
    );
    expect(result).toEqual({
      outcome: "amount_mismatch",
      candidateTransactionIds: ["33333333-3333-4333-8333-333333333333"]
    });
  });

  it("does not auto-match unrelated merchants that only share generic tokens like india or services", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 210_000,
        occurredAt: new Date("2026-10-17T00:00:00.000Z"),
        description: "CARD/DR/ACME INDIA SERVICES"
      },
      [
        candidate({
          amountMinor: 200_000,
          occurredAt: new Date("2026-10-16T00:00:00.000Z"),
          templateDescription: "Zeta India Services"
        })
      ]
    );
    expect(result).toEqual({
      outcome: "amount_mismatch",
      candidateTransactionIds: ["33333333-3333-4333-8333-333333333333"]
    });
  });

  it("flags two variable-amount strong counterparty matches as ambiguous", () => {
    const result = matchIncomingTransaction(
      {
        accountId: ACCOUNT_ID,
        type: "expense",
        amountMinor: 224_371,
        occurredAt: new Date("2026-10-17T00:00:00.000Z"),
        description: "CARD/DR/ANTHROPIC* CLAUDE SUB"
      },
      [
        candidate({
          transactionId: "33333333-3333-4333-8333-333333333333",
          ruleId: RULE_ID,
          amountMinor: 200_000,
          occurredAt: new Date("2026-10-16T00:00:00.000Z"),
          templateDescription: "Claude AI"
        }),
        candidate({
          transactionId: "44444444-4444-4444-8444-444444444444",
          ruleId: OTHER_RULE_ID,
          amountMinor: 210_000,
          occurredAt: new Date("2026-10-16T00:00:00.000Z"),
          templateDescription: "Claude Pro"
        })
      ]
    );
    expect(result).toEqual({
      outcome: "ambiguous",
      candidateTransactionIds: [
        "33333333-3333-4333-8333-333333333333",
        "44444444-4444-4444-8444-444444444444"
      ]
    });
  });
});
