import { Injectable } from "@nestjs/common";
import { fromNodeHeaders } from "better-auth/node";
import {
  ApiKeySchema,
  type ApiKey,
  type ApiKeyPermissions,
  type CreateApiKey,
  type CreateApiKeyResponse,
  type UpdateApiKey
} from "@treasury-ops/shared";
import type { Request } from "express";

import { AuthService } from "../auth/auth.service.js";
import { EntityNotFoundError } from "../common/errors/entity-not-found.error.js";
import {
  IdempotencyPostgresService,
  type IdempotentResult
} from "../common/idempotency/idempotency-postgres.service.js";

type PluginApiKey = Readonly<{
  id: string;
  name: string | null;
  start: string | null;
  permissions: Record<string, string[]> | null;
  enabled: boolean;
  createdAt: Date;
  expiresAt: Date | null;
  lastRequest: Date | null;
}>;

@Injectable()
export class ApiKeysService {
  constructor(
    private readonly authService: AuthService,
    private readonly idempotency: IdempotencyPostgresService
  ) {}

  async create(
    userId: string,
    input: CreateApiKey,
    key: string
  ): Promise<IdempotentResult<CreateApiKeyResponse>> {
    let createdSecret: string | null = null;
    const outcome = await this.idempotency.execute(
      userId,
      "api-key.create",
      key,
      input,
      ApiKeySchema,
      async () => {
        const created = await this.authService.auth.api.createApiKey({
          body: {
            userId,
            name: input.name,
            permissions: toPluginPermissions(input.permissions),
            prefix: "ak_",
            ...(input.expiresAt === undefined ? {} : { expiresIn: secondsUntil(input.expiresAt) })
          }
        });
        createdSecret = created.key;
        return toApiKey(created);
      }
    );
    return {
      result: {
        ...outcome.result,
        // Never persist plaintext API keys in idempotency_records; replays omit the secret.
        key: createdSecret ?? ""
      },
      replayed: outcome.replayed
    };
  }

  async list(request: Request): Promise<ApiKey[]> {
    const { apiKeys } = await this.authService.auth.api.listApiKeys({
      headers: fromNodeHeaders(request.headers)
    });
    return apiKeys.map(toApiKey);
  }

  async update(userId: string, keyId: string, input: UpdateApiKey): Promise<ApiKey> {
    const { permissions, ...rest } = input;
    try {
      const updated = await this.authService.auth.api.updateApiKey({
        body: {
          keyId,
          userId,
          ...rest,
          ...(permissions === undefined ? {} : { permissions: toPluginPermissions(permissions) })
        }
      });
      return toApiKey(updated);
    } catch (error: unknown) {
      if (isBetterAuthNotFoundError(error)) {
        throw new EntityNotFoundError("API key");
      }
      throw error;
    }
  }

  async revoke(userId: string, keyId: string): Promise<void> {
    try {
      await this.authService.auth.api.updateApiKey({
        body: { keyId, userId, enabled: false }
      });
    } catch (error: unknown) {
      if (isBetterAuthNotFoundError(error)) {
        throw new EntityNotFoundError("API key");
      }
      throw error;
    }
  }
}

function isBetterAuthNotFoundError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("statusCode" in error && error.statusCode === 404) return true;
  if ("status" in error && (error.status === "NOT_FOUND" || error.status === 404)) return true;
  return false;
}

function secondsUntil(date: Date): number {
  return Math.max(1, Math.floor((date.getTime() - Date.now()) / 1000));
}

// The plugin's zod schema requires a plain Record<string, string[]> (no optional/undefined
// values), while ApiKeyPermissions has each scope as an optional key. Drop undefined entries
// rather than casting so the result is structurally exact for the installed types.
function toPluginPermissions(permissions: ApiKeyPermissions): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(permissions)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

function toApiKey(key: PluginApiKey): ApiKey {
  return {
    id: key.id,
    name: key.name ?? "",
    start: key.start,
    permissions: key.permissions,
    enabled: key.enabled,
    createdAt: key.createdAt,
    expiresAt: key.expiresAt,
    lastRequest: key.lastRequest
  };
}
