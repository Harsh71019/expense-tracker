import { describe, expect, it } from "vitest";

import { formatActivityAction, parseUserAgent } from "./formatters";

describe("profile formatters", () => {
  it("parses desktop and mobile user agents", () => {
    expect(
      parseUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      )
    ).toEqual({
      browser: "Chrome",
      os: "macOS",
      deviceKind: "desktop",
      label: "Chrome on macOS"
    });

    expect(
      parseUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
      )
    ).toEqual({
      browser: "Safari",
      os: "iOS",
      deviceKind: "mobile",
      label: "Safari on iOS"
    });

    expect(parseUserAgent(null)).toMatchObject({
      deviceKind: "desktop",
      label: "Unknown device"
    });
  });

  it("formats known and unknown audit activity actions", () => {
    expect(formatActivityAction("profile.updated")).toBe("Updated profile display name");
    expect(formatActivityAction("transaction.reversed")).toBe("Reversed transaction");
    expect(formatActivityAction("custom.event_triggered")).toBe("Custom event triggered");
  });
});
