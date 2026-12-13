import { describe, expect, it, vi } from "vitest";

import { requireSession } from "../require-session.middleware.js";

function mockResponse() {
  const response = {
    status: vi.fn(),
    type: vi.fn(),
    send: vi.fn(),
    getHeader: vi.fn().mockReturnValue("req-1")
  };
  response.status.mockReturnValue(response);
  response.type.mockReturnValue(response);
  return response;
}

describe("requireSession", () => {
  it("calls next() when a session exists", async () => {
    const mockAuth = { auth: { api: { getSession: vi.fn().mockResolvedValue({ user: {} }) } } };
    // @ts-expect-error - mock AuthService for unit testing
    const middleware = requireSession(mockAuth);
    const next = vi.fn();
    const response = mockResponse();

    // @ts-expect-error - mock Request for unit testing
    await middleware({ headers: {}, originalUrl: "/api/admin/queues" }, response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(response.status).not.toHaveBeenCalled();
  });

  it("responds 401 RFC 7807 problem+json without calling next() when there is no session", async () => {
    const mockAuth = { auth: { api: { getSession: vi.fn().mockResolvedValue(null) } } };
    // @ts-expect-error - mock AuthService for unit testing
    const middleware = requireSession(mockAuth);
    const next = vi.fn();
    const response = mockResponse();

    // @ts-expect-error - mock Request for unit testing
    await middleware({ headers: {}, originalUrl: "/api/admin/queues" }, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.type).toHaveBeenCalledWith("application/problem+json");
    expect(response.send).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 401,
        code: "auth.unauthenticated",
        message: "Authentication required."
      })
    );
  });

  it("responds 503 RFC 7807 problem+json when getSession throws", async () => {
    const mockAuth = {
      auth: { api: { getSession: vi.fn().mockRejectedValue(new Error("redis down")) } }
    };
    // @ts-expect-error - mock AuthService for unit testing
    const middleware = requireSession(mockAuth);
    const next = vi.fn();
    const response = mockResponse();

    // @ts-expect-error - mock Request for unit testing
    await middleware({ headers: {}, originalUrl: "/api/admin/queues" }, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(503);
    expect(response.type).toHaveBeenCalledWith("application/problem+json");
    expect(response.send).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 503,
        code: "common.dependency_unavailable",
        retryable: true
      })
    );
  });
});
