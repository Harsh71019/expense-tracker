import { describe, expect, it } from "vitest";

import {
  AppError,
  AuthError,
  ConflictError,
  NetworkError,
  PermissionError,
  ValidationError
} from "../errors";
import { makeQueryClient, shouldRetryQuery } from "./client";

describe("makeQueryClient", () => {
  it("returns an isolated cache for every request or browser provider", () => {
    const first = makeQueryClient();
    const second = makeQueryClient();

    first.setQueryData(["profile"], { email: "first@example.com" });

    expect(second).not.toBe(first);
    expect(second.getQueryData(["profile"])).toBeUndefined();
  });
});

describe("shouldRetryQuery", () => {
  it("never retries auth, permission, conflict, validation, or 4xx client errors", () => {
    expect(shouldRetryQuery(0, new AuthError("Unauthorized", { status: 401 }))).toBe(false);
    expect(shouldRetryQuery(0, new PermissionError("Forbidden", { status: 403 }))).toBe(false);
    expect(shouldRetryQuery(0, new ConflictError("Conflict", { status: 409 }))).toBe(false);
    expect(shouldRetryQuery(0, new ValidationError("Invalid", { status: 422 }))).toBe(false);
    expect(shouldRetryQuery(0, new AppError("Not found", { status: 404 }))).toBe(false);
  });

  it("retries transient network and 5xx errors up to two times", () => {
    expect(shouldRetryQuery(0, new NetworkError("Unavailable", { status: 503 }))).toBe(true);
    expect(shouldRetryQuery(1, new NetworkError("Offline"))).toBe(true);
    expect(shouldRetryQuery(2, new NetworkError("Unavailable", { status: 503 }))).toBe(false);
  });
});
