import {
  parseSafeIntegerMinor,
  SpendingQuotesResponseSchema,
  type SpendingQuoteCategory,
  type SpendingQuoteItem,
  type SpendingQuotesResponse
} from "@treasury-ops/shared";

import { toISTCalendarDate } from "../common/time/ist.js";

const SCALE = 1_000_000_000_000n;
const TEN_YEAR_MONTHS = 120;
const ANNUAL_RETURN_BPS = 1_200n;
const MONTHLY_DENOMINATOR = 120_000n;
const DEFAULT_SAMPLE_CUT_MINOR = 200_000; // ₹2,000/mo
const MIN_SAMPLE_CUT_MINOR = 50_000; // ₹500/mo
const HUNDRED_RUPEES_PAISA = 10_000;

export const SPENDING_QUOTES_CATALOG: readonly SpendingQuoteItem[] = [
  {
    id: "buffett-after-saving",
    quote: "Do not save what is left after spending, but spend what is left after saving.",
    author: "Warren Buffett",
    category: "budgeting",
    actionTip:
      "Route your target savings into an SIP or reserve account on payday before discretionary spend starts.",
    estimatedMonthlyImpactNote: "Locks in 20–35% of net salary automatically."
  },
  {
    id: "housel-gap",
    quote:
      "Wealth is what you don't see. It's the cars not purchased, the diamonds not bought, the upgrades declined.",
    author: "Morgan Housel",
    category: "mindset",
    actionTip:
      "Measure financial progress by net worth and runway gained rather than visible lifestyle upgrades.",
    estimatedMonthlyImpactNote: "Cuts status-driven upgrades by 10–25%."
  },
  {
    id: "munger-first-lakh",
    quote:
      "The first ₹1 crore is the hardest, so stop buying things that delay compounding's tipping point.",
    author: "Charlie Munger (adapted)",
    category: "compounding",
    actionTip:
      "Redirect one recurring lifestyle subscription or weekend splurge straight into index compounding.",
    estimatedMonthlyImpactNote: "Accelerates early corpus milestones by months."
  },
  {
    id: "epictetus-wealth",
    quote: "Wealth consists not in having great possessions, but in having few wants.",
    author: "Epictetus",
    category: "mindset",
    actionTip:
      "Before clicking checkout, apply a 48-hour cooling-off rule to any non-essential purchase over ₹1,500.",
    estimatedMonthlyImpactNote: "Eliminates 30–50% of impulse cart orders."
  },
  {
    id: "franklin-small-leaks",
    quote: "Beware of little expenses; a small leak will sink a great ship.",
    author: "Benjamin Franklin",
    category: "impulse_control",
    actionTip:
      "Audit food-delivery convenience fees, cab surges, and forgotten auto-renewals once every Sunday.",
    estimatedMonthlyImpactNote: "Often recovers ₹2,000–₹6,000 per month."
  },
  {
    id: "thoreau-life-cost",
    quote: "The price of anything is the amount of life you exchange for it.",
    author: "Henry David Thoreau",
    category: "opportunity_cost",
    actionTip:
      "Divide any discretionary price tag by your hourly net wage before buying to see the work-hours cost.",
    estimatedMonthlyImpactNote: "Reframes big impulse buys into real workdays."
  },
  {
    id: "naval-freedom",
    quote: "A taste of freedom is worth far more than any upgrade your paycheck can finance.",
    author: "Naval Ravikant",
    category: "opportunity_cost",
    actionTip:
      "Every ₹10,000 saved this month buys roughly ₹400–₹500/year of perpetual passive income later.",
    estimatedMonthlyImpactNote: "Connects daily restraint directly to early retirement."
  },
  {
    id: "collins-f-you-money",
    quote:
      "Stop thinking about what your money can buy. Start thinking about what your money can earn.",
    author: "JL Collins",
    category: "compounding",
    actionTip:
      "Sweep unspent weekly cash-flow surplus into productive investments instead of letting it sit idle.",
    estimatedMonthlyImpactNote: "Turns end-of-month leftovers into permanent income."
  },
  {
    id: "sethi-conscious-spending",
    quote:
      "Spend extravagantly on the things you love, and cut costs mercilessly on the things you don't.",
    author: "Ramit Sethi",
    category: "budgeting",
    actionTip:
      "Pick your top 2 joy categories and trim 25% from low-value convenience spending elsewhere.",
    estimatedMonthlyImpactNote: "Sustains high savings without feeling deprived."
  },
  {
    id: "rogers-impressions",
    quote:
      "Too many people spend money they haven't earned, to buy things they don't want, to impress people they don't like.",
    author: "Will Rogers",
    category: "lifestyle_creep",
    actionTip:
      "Keep fixed lifestyle costs flat for 12 months whenever you receive a raise or bonus.",
    estimatedMonthlyImpactNote: "Captures 70–100% of salary increments for corpus."
  },
  {
    id: "seneca-enough",
    quote: "It is not the man who has too little, but the man who craves more, that is poor.",
    author: "Seneca",
    category: "lifestyle_creep",
    actionTip: "Cap recurring EMIs and fixed monthly commitments under 30% of take-home pay.",
    estimatedMonthlyImpactNote: "Preserves monthly flexibility and savings rate."
  },
  {
    id: "stanley-stealth-wealth",
    quote: "Big hat, no cattle — high income without high savings only builds a fragile lifestyle.",
    author: "Thomas J. Stanley",
    category: "lifestyle_creep",
    actionTip:
      "Track your savings rate alongside salary so raises actually shorten your years to retirement.",
    estimatedMonthlyImpactNote: "Protects savings rate as income grows."
  },
  {
    id: "clear-habit-tax",
    quote:
      "Every rupee spent out of boredom or friction is a vote against your future self's time.",
    author: "James Clear (adapted)",
    category: "impulse_control",
    actionTip:
      "Remove saved cards from quick-commerce apps and set a single weekly discretionary cash allowance.",
    estimatedMonthlyImpactNote: "Adds friction that stops late-night impulse orders."
  },
  {
    id: "bogle-time-friend",
    quote: "Time is your friend; impulse is your enemy. Let compounding do the heavy lifting.",
    author: "John C. Bogle",
    category: "compounding",
    actionTip:
      "Automate investments the morning after salary credit so market time replaces willpower.",
    estimatedMonthlyImpactNote: "Maximizes time in the market every single month."
  }
] as const;

export type SpendingQuotesInput = Readonly<{
  now: Date;
  topDrainCategory: string | null;
  topDrainMinor: number;
  savingsRatePct: number | null;
}>;

/**
 * Pure BigInt fixed-point compound projection for `monthlyMinor` invested
 * monthly for `months` at `ANNUAL_RETURN_BPS` nominal p.a. compounded monthly.
 */
function compoundMonthlySipMinor(monthlyMinor: number, months: number): number {
  if (monthlyMinor <= 0 || months <= 0) return 0;
  let corpusScaled = 0n;
  const monthlyScaled = BigInt(monthlyMinor) * SCALE;
  for (let month = 0; month < months; month++) {
    const interestScaled =
      (corpusScaled * ANNUAL_RETURN_BPS + MONTHLY_DENOMINATOR / 2n) / MONTHLY_DENOMINATOR;
    corpusScaled = corpusScaled + interestScaled + monthlyScaled;
  }
  return parseSafeIntegerMinor((corpusScaled + SCALE / 2n) / SCALE);
}

function selectPreferredCategories(input: SpendingQuotesInput): readonly SpendingQuoteCategory[] {
  if (input.savingsRatePct !== null && input.savingsRatePct < 20) {
    return ["budgeting", "impulse_control", "lifestyle_creep"];
  }
  if (input.topDrainMinor > 0) {
    return ["opportunity_cost", "impulse_control", "compounding"];
  }
  return ["compounding", "mindset", "budgeting"];
}

function deterministicDaySeed(dateKey: string): number {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function computeSampleMonthlyCutMinor(topDrainMinor: number): number {
  if (topDrainMinor <= 0) return DEFAULT_SAMPLE_CUT_MINOR;
  const tenPct = Math.round(topDrainMinor / 10);
  const roundedToHundred = Math.round(tenPct / HUNDRED_RUPEES_PAISA) * HUNDRED_RUPEES_PAISA;
  return Math.min(topDrainMinor, Math.max(MIN_SAMPLE_CUT_MINOR, roundedToHundred));
}

export function buildSpendingQuotesResponse(input: SpendingQuotesInput): SpendingQuotesResponse {
  const dateKey = toISTCalendarDate(input.now);
  const preferred = selectPreferredCategories(input);
  const preferredPool = SPENDING_QUOTES_CATALOG.filter((item) => preferred.includes(item.category));
  const pool = preferredPool.length > 0 ? preferredPool : SPENDING_QUOTES_CATALOG;
  const seed = deterministicDaySeed(dateKey);
  const featured = pool[seed % pool.length] ?? SPENDING_QUOTES_CATALOG[0];

  if (featured === undefined) {
    throw new Error("Spending quotes catalog cannot be empty.");
  }

  // Put the featured quote first, followed by the remaining quotes in deterministic rotation
  const remaining = SPENDING_QUOTES_CATALOG.filter((item) => item.id !== featured.id);
  const rotationOffset = remaining.length > 0 ? seed % remaining.length : 0;
  const rotatedRemaining = [
    ...remaining.slice(rotationOffset),
    ...remaining.slice(0, rotationOffset)
  ];
  const quotes = [featured, ...rotatedRemaining];

  const sampleMonthlyCutMinor = computeSampleMonthlyCutMinor(input.topDrainMinor);
  const sampleTenYearCorpusMinor = compoundMonthlySipMinor(sampleMonthlyCutMinor, TEN_YEAR_MONTHS);

  return SpendingQuotesResponseSchema.parse({
    featured,
    quotes,
    context: {
      dateKey,
      topDrainCategory: input.topDrainCategory,
      topDrainMinor: Math.max(0, input.topDrainMinor),
      savingsRatePct: input.savingsRatePct,
      sampleMonthlyCutMinor,
      sampleTenYearCorpusMinor
    }
  });
}
