export type HubId = "overview" | "money" | "plan" | "wealth" | "tools";

export type SubLink = Readonly<{
  label: string;
  href: string;
}>;

export type AppHub = Readonly<{
  id: HubId;
  label: string;
  href: string;
  accent: string;
  aurora: readonly [string, string, string];
  sparks: readonly [string, string, string];
  prefixes: readonly string[];
  subLinks: readonly SubLink[];
}>;

const COMMUTE_AURORA: readonly [string, string, string] = ["#2b4cff", "#13d1a0", "#7b4dff"];

export const APP_HUBS: readonly AppHub[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    accent: "#4f8dff",
    aurora: COMMUTE_AURORA,
    sparks: ["#4f8dff", "#2dd4a0", "#9b7bff"],
    prefixes: ["/", "/lifetime", "/insights", "/reports"],
    subLinks: [
      { label: "Dashboard", href: "/" },
      { label: "Lifetime", href: "/lifetime" },
      { label: "Insights", href: "/insights" },
      { label: "Reports", href: "/reports" }
    ]
  },
  {
    id: "money",
    label: "Money",
    href: "/transactions",
    accent: "#2dd4a0",
    aurora: COMMUTE_AURORA,
    sparks: ["#2dd4a0", "#38bdf8", "#4f8dff"],
    prefixes: [
      "/transactions",
      "/accounts",
      "/transfers",
      "/bills",
      "/emis",
      "/recurring",
      "/debts-given",
      "/add"
    ],
    subLinks: [
      { label: "Transactions", href: "/transactions" },
      { label: "Accounts", href: "/accounts" },
      { label: "Transfers", href: "/transfers" },
      { label: "Bills", href: "/bills" },
      { label: "EMI plans", href: "/emis" },
      { label: "Recurring", href: "/recurring" },
      { label: "Debts given", href: "/debts-given" }
    ]
  },
  {
    id: "plan",
    label: "Plan",
    href: "/budgets",
    accent: "#ffb347",
    aurora: COMMUTE_AURORA,
    sparks: ["#ffb347", "#ff7a45", "#fb5f78"],
    prefixes: ["/budgets", "/goals", "/retirement", "/cash-flow", "/spending-warnings", "/safety"],
    subLinks: [
      { label: "Budgets", href: "/budgets" },
      { label: "Goals", href: "/goals" },
      { label: "Retirement", href: "/retirement" },
      { label: "Cash flow", href: "/cash-flow" },
      { label: "Patterns", href: "/spending-warnings" },
      { label: "Safety", href: "/safety" }
    ]
  },
  {
    id: "wealth",
    label: "Wealth",
    href: "/assets",
    accent: "#9b7bff",
    aurora: COMMUTE_AURORA,
    sparks: ["#9b7bff", "#4f8dff", "#38bdf8"],
    prefixes: ["/assets", "/portfolio-import"],
    subLinks: [
      { label: "Assets & Net Worth", href: "/assets" },
      { label: "Portfolio import", href: "/portfolio-import" }
    ]
  },
  {
    id: "tools",
    label: "Tools",
    href: "/review",
    accent: "#38bdf8",
    aurora: COMMUTE_AURORA,
    sparks: ["#38bdf8", "#9b7bff", "#ff5fa8"],
    prefixes: [
      "/review",
      "/imports",
      "/categories",
      "/category-rules",
      "/export",
      "/settings",
      "/onboarding",
      "/more"
    ],
    subLinks: [
      { label: "Review", href: "/review" },
      { label: "Imports", href: "/imports" },
      { label: "Categories", href: "/categories" },
      { label: "Rules", href: "/category-rules" },
      { label: "Export", href: "/export" },
      { label: "Settings", href: "/settings" }
    ]
  }
] as const;

export function hubForPathname(pathname: string): AppHub {
  const defaultHub: AppHub = APP_HUBS[0] ?? {
    id: "overview",
    label: "Overview",
    href: "/",
    accent: "#4f8dff",
    aurora: ["#4f8dff", "#2dd4a0", "#9b7bff"],
    sparks: ["#4f8dff", "#2dd4a0", "#9b7bff"],
    prefixes: ["/"],
    subLinks: []
  };

  if (pathname === "/") {
    return defaultHub;
  }

  for (const hub of APP_HUBS) {
    for (const prefix of hub.prefixes) {
      if (prefix !== "/" && (pathname === prefix || pathname.startsWith(`${prefix}/`))) {
        return hub;
      }
    }
  }

  return defaultHub;
}
