import type { AccountType } from "@treasury-ops/shared";
import { Banknote, CreditCard, Landmark, TrendingUp, Wallet, type LucideIcon } from "lucide-react";

export type AccountTypeMeta = Readonly<{
  value: AccountType;
  label: string;
  pluralLabel: string;
  shortDesc: string;
  icon: LucideIcon;
  color: string;
  badgeClass: string;
  iconBoxClass: string;
}>;

export const ACCOUNT_TYPE_LIST: readonly AccountTypeMeta[] = [
  {
    value: "bank",
    label: "Bank",
    pluralLabel: "Banks",
    shortDesc: "Savings, salary, or checking",
    icon: Landmark,
    color: "var(--color-chart-1)",
    badgeClass: "border-accent/25 bg-accent/10 text-accent",
    iconBoxClass: "border-accent/25 bg-accent/12 text-accent"
  },
  {
    value: "credit_card",
    label: "Credit card",
    pluralLabel: "Cards",
    shortDesc: "Statement cycle & bill dues",
    icon: CreditCard,
    color: "var(--color-expense)",
    badgeClass: "border-expense/25 bg-expense/10 text-expense",
    iconBoxClass: "border-expense/25 bg-expense/12 text-expense"
  },
  {
    value: "cash",
    label: "Cash",
    pluralLabel: "Cash",
    shortDesc: "Physical wallet or petty cash",
    icon: Banknote,
    color: "var(--color-income)",
    badgeClass: "border-income/25 bg-income/10 text-income",
    iconBoxClass: "border-income/25 bg-income/12 text-income"
  },
  {
    value: "wallet",
    label: "Wallet",
    pluralLabel: "Wallets",
    shortDesc: "UPI Lite, Paytm, transit cards",
    icon: Wallet,
    color: "var(--color-chart-6)",
    badgeClass: "border-sky-500/25 bg-sky-500/10 text-sky-400",
    iconBoxClass: "border-sky-500/25 bg-sky-500/12 text-sky-400"
  },
  {
    value: "investment",
    label: "Investment",
    pluralLabel: "Investments",
    shortDesc: "Brokerage, cash sweeps, funds",
    icon: TrendingUp,
    color: "var(--color-chart-4)",
    badgeClass: "border-violet-500/25 bg-violet-500/10 text-violet-400",
    iconBoxClass: "border-violet-500/25 bg-violet-500/12 text-violet-400"
  }
];

export function getAccountTypeMeta(type: AccountType): AccountTypeMeta {
  const found = ACCOUNT_TYPE_LIST.find((item) => item.value === type);
  if (found === undefined) throw new Error(`Unknown account type: ${type}`);
  return found;
}

export function formatShortISTDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

export function formatLastActivity(date: Date | null): string {
  if (date === null) return "No activity yet";
  const diffMs = Date.now() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return "Active just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatShortISTDate(date);
}
