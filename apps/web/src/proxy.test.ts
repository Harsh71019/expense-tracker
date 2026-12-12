import { getSessionCookie } from "better-auth/cookies";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "./proxy";

vi.mock("better-auth/cookies", () => ({ getSessionCookie: vi.fn() }));

const mockedGetSessionCookie = vi.mocked(getSessionCookie);

describe("proxy", () => {
  beforeEach(() => {
    mockedGetSessionCookie.mockReset();
  });

  it("redirects missing sessions to login with the requested pathname", () => {
    mockedGetSessionCookie.mockReturnValue(null);

    const response = proxy(new NextRequest("http://localhost:3000/transactions?limit=50"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Ftransactions%3Flimit%3D50"
    );
  });

  it("allows requests that contain a session cookie", () => {
    mockedGetSessionCookie.mockReturnValue("session-token");

    const response = proxy(new NextRequest("http://localhost:3000/transactions"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["/login", "/register"])("allows the public auth path %s without a session", (path) => {
    const response = proxy(new NextRequest(`http://localhost:3000${path}`));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(mockedGetSessionCookie).not.toHaveBeenCalled();
  });

  it.each(["/login", "/register"])(
    "redirects a stray POST to %s back to a GET of the same URL",
    (path) => {
      const response = proxy(
        new NextRequest(`http://localhost:3000${path}?next=%2Ftransactions`, { method: "POST" })
      );

      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(
        `http://localhost:3000${path}?next=%2Ftransactions`
      );
      expect(mockedGetSessionCookie).not.toHaveBeenCalled();
    }
  );

  it.each(["/icon.svg", "/apple-icon.png", "/favicon.ico"])(
    "serves the site icon %s without running the auth check",
    (path) => {
      expect(unstable_doesMiddlewareMatch({ config, url: path })).toBe(false);
    }
  );

  it("still runs the auth check on app pages", () => {
    expect(unstable_doesMiddlewareMatch({ config, url: "/transactions" })).toBe(true);
  });
});
