import {
  calendarDayDistance,
  type RecurringRuleId,
  type TransactionId
} from "@treasury-ops/shared";

import { normalizeTransactionText } from "../common/transaction-text/normalize-transaction-text.js";
import { jaroWinklerSimilarityBps } from "../common/transaction-text/similarity.js";

export const RECONCILIATION_WINDOW_DAYS = 3;

export type RecurringCandidate = Readonly<{
  transactionId: TransactionId;
  ruleId: RecurringRuleId;
  accountId: string;
  type: "expense" | "income";
  amountMinor: number;
  occurredAt: Date;
  templateDescription: string;
}>;

export type IncomingTransaction = Readonly<{
  accountId: string;
  type: "expense" | "income";
  amountMinor: number;
  occurredAt: Date;
  description: string;
}>;

export type ReconciliationMatch =
  | Readonly<{ outcome: "no_match" }>
  | Readonly<{
      outcome: "auto_matched";
      recurringTransactionId: TransactionId;
      recurringRuleId: RecurringRuleId;
    }>
  | Readonly<{ outcome: "ambiguous"; candidateTransactionIds: readonly TransactionId[] }>
  | Readonly<{ outcome: "amount_mismatch"; candidateTransactionIds: readonly TransactionId[] }>;

/**
 * True when both descriptions carry at least one identical reference token
 * (e.g. a bank's e-mandate/SI Hub ID embedded as `mandate:<id>`), per
 * normalizeTransactionText(). A stable per-subscription identifier like this
 * survives a price change, unlike amountMinor — see tier 0 below.
 */
function sharesReferenceToken(incomingDescription: string, candidateDescription: string): boolean {
  const incomingValues = new Set(
    normalizeTransactionText(incomingDescription).referenceTokens.map((token) => token.value)
  );
  if (incomingValues.size === 0) return false;
  return normalizeTransactionText(candidateDescription).referenceTokens.some((token) =>
    incomingValues.has(token.value)
  );
}

const COUNTERPARTY_TOKEN_SIMILARITY_BPS = 9_000;
const MIN_DISTINCTIVE_TOKEN_LENGTH = 4;
const VARIABLE_AMOUNT_TOLERANCE_BPS = 1_500; // 15% tolerance for FX/tax drift on strong merchant match

const GENERIC_MERCHANT_TOKENS = new Set([
  "auto",
  "bill",
  "corp",
  "india",
  "limited",
  "online",
  "plan",
  "plus",
  "private",
  "service",
  "services",
  "store",
  "subscr",
  "subs",
  "tech"
]);

function isDistinctiveToken(token: string): boolean {
  return token.length >= MIN_DISTINCTIVE_TOKEN_LENGTH && !GENERIC_MERCHANT_TOKENS.has(token);
}

/**
 * Pure integer basis-point check: true when |incoming - candidate| <= 15% of candidate.
 * Covers FX fluctuations and card markup on USD-billed subscriptions (e.g. Claude/OpenAI)
 * without using floating point on integer-paise amounts.
 */
function isWithinVariableAmountTolerance(incomingMinor: number, candidateMinor: number): boolean {
  if (candidateMinor <= 0) return false;
  const diff = Math.abs(incomingMinor - candidateMinor);
  return diff * 10_000 <= candidateMinor * VARIABLE_AMOUNT_TOLERANCE_BPS;
}

/**
 * Bank descriptions add transport words and sometimes legal suffixes
 * (`OpenAILLC`) that a human-authored recurring description (`OpenAI`) does
 * not. The normalizer removes the transport layer; this final comparison is
 * deliberately conservative so amount/date alone never becomes authority
 * for an automatic reversal.
 */
function hasStrongCounterpartyMatch(
  incomingDescription: string,
  candidateDescription: string
): boolean {
  const incoming = normalizeTransactionText(incomingDescription);
  const candidate = normalizeTransactionText(candidateDescription);
  if (incoming.counterpartyKey === null || candidate.counterpartyKey === null) return false;
  if (incoming.counterpartyKey === candidate.counterpartyKey) return true;

  const compactIncoming = incoming.counterpartyKey.replaceAll(" ", "");
  const compactCandidate = candidate.counterpartyKey.replaceAll(" ", "");
  if (
    Math.min(compactIncoming.length, compactCandidate.length) >= MIN_DISTINCTIVE_TOKEN_LENGTH &&
    (compactIncoming.includes(compactCandidate) || compactCandidate.includes(compactIncoming))
  ) {
    return true;
  }

  for (const incomingToken of incoming.tokens) {
    if (!isDistinctiveToken(incomingToken)) continue;
    for (const candidateToken of candidate.tokens) {
      if (!isDistinctiveToken(candidateToken)) continue;
      if (
        incomingToken === candidateToken ||
        jaroWinklerSimilarityBps(incomingToken, candidateToken) >= COUNTERPARTY_TOKEN_SIMILARITY_BPS
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Three-tier match, mirroring statement-matcher.ts's rank-then-classify
 * shape: tier 0 looks for a stable per-subscription reference token shared
 * between the incoming description and a candidate's recurring-rule
 * templateDescription (see sharesReferenceToken) — this beats amount
 * entirely, since a subscription price change shouldn't break the match.
 * Tier 1 requires an exact amount plus strong normalized-counterparty match.
 * Exact amount/date without merchant evidence is review-only: equal money is
 * not identity. Tier 2 drops the amount filter to catch "same account, same
 * rough date, but the number is off" (price change, partial charge) -- the
 * case the user explicitly wants flagged rather than silently ignored.
 */
export function matchIncomingTransaction(
  incoming: IncomingTransaction,
  candidates: readonly RecurringCandidate[]
): ReconciliationMatch {
  const sameAccountAndType = candidates.filter(
    (candidate) => candidate.accountId === incoming.accountId && candidate.type === incoming.type
  );

  const sameWindow = sameAccountAndType.filter(
    (candidate) =>
      calendarDayDistance(candidate.occurredAt, incoming.occurredAt) <= RECONCILIATION_WINDOW_DAYS
  );

  const mandateMatches = sameWindow.filter((candidate) =>
    sharesReferenceToken(incoming.description, candidate.templateDescription)
  );
  if (mandateMatches.length === 1) {
    const [only] = mandateMatches;
    if (only === undefined) throw new Error("unreachable: mandateMatches.length === 1");
    return {
      outcome: "auto_matched",
      recurringTransactionId: only.transactionId,
      recurringRuleId: only.ruleId
    };
  }
  if (mandateMatches.length > 1) {
    return {
      outcome: "ambiguous",
      candidateTransactionIds: mandateMatches.map((candidate) => candidate.transactionId)
    };
  }

  const exact = sameWindow.filter((candidate) => candidate.amountMinor === incoming.amountMinor);
  const exactCounterpartyMatches = exact.filter((candidate) =>
    hasStrongCounterpartyMatch(incoming.description, candidate.templateDescription)
  );
  if (exactCounterpartyMatches.length === 1) {
    const [only] = exactCounterpartyMatches;
    if (only === undefined) throw new Error("unreachable: exact.length === 1");
    return {
      outcome: "auto_matched",
      recurringTransactionId: only.transactionId,
      recurringRuleId: only.ruleId
    };
  }
  if (exactCounterpartyMatches.length > 1) {
    return {
      outcome: "ambiguous",
      candidateTransactionIds: exactCounterpartyMatches.map((candidate) => candidate.transactionId)
    };
  }

  // Exact money/date without merchant evidence is useful review evidence,
  // but not enough to silently reverse an append-only ledger entry.
  if (exact.length > 0) {
    return {
      outcome: "ambiguous",
      candidateTransactionIds: exact.map((candidate) => candidate.transactionId)
    };
  }

  // Tier 1.5: strong merchant identity within ±15% amount tolerance covers
  // USD-billed / FX-varying subscriptions (e.g. Claude/OpenAI card charges)
  // without a bank e-mandate token, so both auto-post placeholders and
  // manual-post expected occurrences link cleanly instead of doubling.
  const variableCounterpartyMatches = sameWindow.filter(
    (candidate) =>
      hasStrongCounterpartyMatch(incoming.description, candidate.templateDescription) &&
      isWithinVariableAmountTolerance(incoming.amountMinor, candidate.amountMinor)
  );
  if (variableCounterpartyMatches.length === 1) {
    const [only] = variableCounterpartyMatches;
    if (only === undefined)
      throw new Error("unreachable: variableCounterpartyMatches.length === 1");
    return {
      outcome: "auto_matched",
      recurringTransactionId: only.transactionId,
      recurringRuleId: only.ruleId
    };
  }
  if (variableCounterpartyMatches.length > 1) {
    return {
      outcome: "ambiguous",
      candidateTransactionIds: variableCounterpartyMatches.map(
        (candidate) => candidate.transactionId
      )
    };
  }

  if (sameWindow.length > 0) {
    return {
      outcome: "amount_mismatch",
      candidateTransactionIds: sameWindow.map((candidate) => candidate.transactionId)
    };
  }

  return { outcome: "no_match" };
}
