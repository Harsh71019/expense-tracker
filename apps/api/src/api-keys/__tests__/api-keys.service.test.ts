import { describe, expect, it, vi } from "vitest";

import { ApiKeysService } from "../api-keys.service.js";

function pluginKey(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    id: "key-1",
    name: "n8n",
    start: "ak_ab",
    permissions: { transactions: ["write"] },
    enabled: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    expiresAt: null,
    lastRequest: null,
    ...overrides
  };
}

function mockIdempotency(): {
  execute: ReturnType<typeof vi.fn>;
} {
  return {
    execute: vi.fn(async (_userId, _op, _key, _intent, _schema, work) => {
      const result = await work({});
      return { result, replayed: false };
    })
  };
}

describe("ApiKeysService", () => {
  it("creates a key, passing the caller's userId and the raw permissions through", async () => {
    const mockAuthService = {
      auth: {
        api: { createApiKey: vi.fn().mockResolvedValue({ ...pluginKey(), key: "ak_secret" }) }
      }
    };
    // @ts-expect-error - mock AuthService for unit testing
    const service = new ApiKeysService(mockAuthService, mockIdempotency());

    const result = await service.create(
      "user-1",
      { name: "n8n", permissions: { transactions: ["write"] } },
      "key-1"
    );

    expect(mockAuthService.auth.api.createApiKey).toHaveBeenCalledWith({
      body: {
        userId: "user-1",
        name: "n8n",
        permissions: { transactions: ["write"] },
        prefix: "ak_"
      }
    });
    expect(result.result).toMatchObject({ id: "key-1", key: "ak_secret" });
  });

  it("does not persist the plaintext key in idempotency records and omits it on replay", async () => {
    const storedMetadata = pluginKey();
    const idempotency = {
      execute: vi.fn().mockResolvedValue({ result: storedMetadata, replayed: true })
    };
    const mockAuthService = {
      auth: { api: { createApiKey: vi.fn() } }
    };
    // @ts-expect-error - mock AuthService and IdempotencyPostgresService for unit testing
    const service = new ApiKeysService(mockAuthService, idempotency);

    const replayed = await service.create(
      "user-1",
      { name: "n8n", permissions: { transactions: ["write"] } },
      "key-1"
    );

    expect(replayed.replayed).toBe(true);
    expect(replayed.result.key).toBe("");
    expect(mockAuthService.auth.api.createApiKey).not.toHaveBeenCalled();
  });

  it("converts an expiresAt date into expiresIn seconds for createApiKey", async () => {
    const createApiKey = vi
      .fn<(input: { body: { expiresIn?: number } }) => Promise<Record<string, unknown>>>()
      .mockResolvedValue({ ...pluginKey(), key: "ak_secret" });
    const mockAuthService = { auth: { api: { createApiKey } } };
    // @ts-expect-error - mock AuthService for unit testing
    const service = new ApiKeysService(mockAuthService, mockIdempotency());
    const expiresAt = new Date(Date.now() + 3_600_000);

    await service.create(
      "user-1",
      { name: "n8n", permissions: { accounts: ["read"] }, expiresAt },
      "key-1"
    );

    const call = createApiKey.mock.calls[0]?.[0];
    expect(call?.body.expiresIn).toBeGreaterThan(3_500);
    expect(call?.body.expiresIn).toBeLessThanOrEqual(3_600);
  });

  it("lists keys by forwarding the request's headers, not a userId", async () => {
    const mockAuthService = {
      auth: { api: { listApiKeys: vi.fn().mockResolvedValue({ apiKeys: [pluginKey()] }) } }
    };
    // @ts-expect-error - mock AuthService for unit testing
    const service = new ApiKeysService(mockAuthService, mockIdempotency());
    const mockRequest = { headers: { cookie: "better-auth.session_token=abc" } };

    // @ts-expect-error - mock Express Request for unit testing
    const result = await service.list(mockRequest);

    expect(mockAuthService.auth.api.listApiKeys).toHaveBeenCalledWith(
      expect.objectContaining({ headers: expect.any(Headers) })
    );
    expect(result).toEqual([expect.objectContaining({ id: "key-1", name: "n8n", start: "ak_ab" })]);
  });

  it("updates a key, scoping by the caller's userId", async () => {
    const mockAuthService = {
      auth: { api: { updateApiKey: vi.fn().mockResolvedValue(pluginKey({ name: "renamed" })) } }
    };
    // @ts-expect-error - mock AuthService for unit testing
    const service = new ApiKeysService(mockAuthService, mockIdempotency());

    const result = await service.update("user-1", "key-1", { name: "renamed" });

    expect(mockAuthService.auth.api.updateApiKey).toHaveBeenCalledWith({
      body: { keyId: "key-1", userId: "user-1", name: "renamed" }
    });
    expect(result.name).toBe("renamed");
  });

  it("updates permissions and maps a nullable plugin name to an empty string", async () => {
    const updateApiKey = vi.fn().mockResolvedValue(pluginKey({ name: null }));
    const mockAuthService = { auth: { api: { updateApiKey } } };
    // @ts-expect-error - mock AuthService for unit testing
    const service = new ApiKeysService(mockAuthService, mockIdempotency());

    const result = await service.update("user-1", "key-1", {
      permissions: { transactions: ["write"], categories: ["read"] }
    });

    expect(updateApiKey).toHaveBeenCalledWith({
      body: {
        keyId: "key-1",
        userId: "user-1",
        permissions: { transactions: ["write"], categories: ["read"] }
      }
    });
    expect(result.name).toBe("");
  });

  it("clamps already-expired API key durations to one second", async () => {
    const createApiKey = vi.fn().mockResolvedValue({ ...pluginKey(), key: "ak_secret" });
    const mockAuthService = { auth: { api: { createApiKey } } };
    // @ts-expect-error - mock AuthService for unit testing
    const service = new ApiKeysService(mockAuthService, mockIdempotency());

    await service.create(
      "user-1",
      {
        name: "expired",
        permissions: {},
        expiresAt: new Date(Date.now() - 1_000)
      },
      "key-1"
    );

    expect(createApiKey).toHaveBeenCalledWith({
      body: expect.objectContaining({ expiresIn: 1 })
    });
  });

  it("revokes a key by disabling it via updateApiKey, scoped by userId", async () => {
    const mockAuthService = {
      auth: { api: { updateApiKey: vi.fn().mockResolvedValue(pluginKey({ enabled: false })) } }
    };
    // @ts-expect-error - mock AuthService for unit testing
    const service = new ApiKeysService(mockAuthService, mockIdempotency());

    await service.revoke("user-1", "key-1");

    expect(mockAuthService.auth.api.updateApiKey).toHaveBeenCalledWith({
      body: { keyId: "key-1", userId: "user-1", enabled: false }
    });
  });
});
