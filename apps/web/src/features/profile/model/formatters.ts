export const PROFILE_ACTIVITY_PAGE_SIZE = 10;

export interface ParsedUserAgent {
  browser: string;
  os: string;
  deviceKind: "desktop" | "mobile";
  label: string;
}

export function parseUserAgent(userAgent: string | null | undefined): ParsedUserAgent {
  if (userAgent === null || userAgent === undefined || userAgent.trim() === "") {
    return {
      browser: "Unknown browser",
      os: "Unknown device",
      deviceKind: "desktop",
      label: "Unknown device"
    };
  }

  const ua = userAgent;

  let browser = "Browser";
  if (/Edg\//i.test(ua)) {
    browser = "Edge";
  } else if (/OPR\/|Opera/i.test(ua)) {
    browser = "Opera";
  } else if (/Chrome\/|CriOS\//i.test(ua)) {
    browser = "Chrome";
  } else if (/Firefox\/|FxiOS\//i.test(ua)) {
    browser = "Firefox";
  } else if (/Safari\//i.test(ua)) {
    browser = "Safari";
  }

  let os = "Unknown OS";
  let deviceKind: "desktop" | "mobile" = "desktop";
  if (/iPhone|iPad|iPod/i.test(ua)) {
    os = /iPad/i.test(ua) ? "iPadOS" : "iOS";
    deviceKind = "mobile";
  } else if (/Android/i.test(ua)) {
    os = "Android";
    deviceKind = "mobile";
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = "macOS";
  } else if (/Windows/i.test(ua)) {
    os = "Windows";
  } else if (/Linux/i.test(ua)) {
    os = "Linux";
  }

  return {
    browser,
    os,
    deviceKind,
    label: `${browser} on ${os}`
  };
}

const ACTION_LABELS: Record<string, string> = {
  "profile.updated": "Updated profile display name",
  "transaction.created": "Recorded transaction",
  "transaction.reversed": "Reversed transaction",
  "transfer.created": "Recorded transfer",
  "transfer.reversed": "Reversed transfer",
  "account.created": "Created account",
  "account.updated": "Updated account",
  "account.archived": "Archived account",
  "import.committed": "Committed statement import",
  "import.reversed": "Reversed statement import",
  "recurring.created": "Created recurring rule",
  "recurring.posted": "Posted recurring transaction",
  "goal.created": "Created goal",
  "goal.contributed": "Added goal contribution",
  "budget.upserted": "Updated budget",
  "bill.paid": "Paid credit card bill"
};

export function formatActivityAction(action: string): string {
  const known = ACTION_LABELS[action];
  if (known !== undefined) {
    return known;
  }

  const normalized = action
    .replace(/[._-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (normalized === "") {
    return "Account event";
  }
  return `${normalized[0]?.toUpperCase() ?? ""}${normalized.slice(1)}`;
}

const istDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata"
});

const istDateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata"
});

export function formatIstDate(date: Date): string {
  return istDateFormatter.format(date);
}

export function formatIstDateTime(date: Date): string {
  return istDateTimeFormatter.format(date);
}
