import { z } from "zod";

const portSchema = z.coerce.number().int().min(1).max(65_535);
const positiveMillisecondsSchema = z.coerce.number().int().min(100).max(300_000);
const booleanStringSchema = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1");
const aes256KeySchema = z
  .string()
  .base64()
  .refine((value) => Buffer.from(value, "base64").byteLength === 32, {
    message: "Expected a base64-encoded 32-byte AES-256 key."
  });

export const RuntimeEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_PORT: portSchema.default(4000),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "fatal"]).default("info"),
    LOG_PRETTY: booleanStringSchema.default(false),
    SEQ_URL: z.string().url().optional(),
    SEQ_API_KEY: z.string().min(1).optional(),
    NTFY_URL: z.string().url().optional(),
    NTFY_TOPIC: z.string().min(1).optional(),
    SERVICE_ROLE: z.enum(["api", "worker"]).default("api"),
    DATABASE_URL: z.string().url(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    DATABASE_CONNECTION_TIMEOUT_MS: positiveMillisecondsSchema.default(5_000),
    DATABASE_QUERY_TIMEOUT_MS: positiveMillisecondsSchema.default(10_000),
    DATABASE_STATEMENT_TIMEOUT_MS: positiveMillisecondsSchema.default(10_000),
    DATABASE_LOCK_TIMEOUT_MS: positiveMillisecondsSchema.default(5_000),
    DATABASE_IDLE_IN_TXN_TIMEOUT_MS: positiveMillisecondsSchema.default(30_000),
    REDIS_URL: z.string().url(),
    READINESS_TIMEOUT_MS: positiveMillisecondsSchema.default(2_000),
    GRACEFUL_SHUTDOWN_TIMEOUT_MS: positiveMillisecondsSchema.default(15_000),
    APP_TIMEZONE: z.literal("Asia/Kolkata").default("Asia/Kolkata"),
    TRUSTED_ORIGINS: z.string().min(1),
    GIT_SHA: z.string().min(1).default("development"),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.string().url(),
    AUTH_COOKIE_SECURE: booleanStringSchema.default(false),
    DISABLE_SIGNUP: booleanStringSchema.default(false),
    DISABLE_RATE_LIMITING: booleanStringSchema.default(false),
    PORTFOLIO_IMPORT_ENCRYPTION_KEY: aes256KeySchema.optional()
  })
  .superRefine((environment, context) => {
    if (
      environment.NODE_ENV !== "test" &&
      environment.PORTFOLIO_IMPORT_ENCRYPTION_KEY === undefined
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["PORTFOLIO_IMPORT_ENCRYPTION_KEY"],
        message: "Portfolio import encryption requires a base64-encoded 32-byte AES-256 key."
      });
    }

    if (
      environment.NODE_ENV === "production" &&
      environment.BETTER_AUTH_URL.startsWith("https://") &&
      !environment.AUTH_COOKIE_SECURE
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUTH_COOKIE_SECURE"],
        message: "AUTH_COOKIE_SECURE must be true in production when BETTER_AUTH_URL uses HTTPS."
      });
    }

    if (environment.NODE_ENV === "production" && environment.DISABLE_RATE_LIMITING) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DISABLE_RATE_LIMITING"],
        message: "DISABLE_RATE_LIMITING cannot be enabled in production."
      });
    }

    const hasNtfyUrl = environment.NTFY_URL !== undefined;
    const hasNtfyTopic = environment.NTFY_TOPIC !== undefined;
    if (hasNtfyUrl !== hasNtfyTopic) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasNtfyUrl ? "NTFY_TOPIC" : "NTFY_URL"],
        message: "NTFY_URL and NTFY_TOPIC must either both be set or both be omitted."
      });
    }
  });

export type RuntimeEnv = z.infer<typeof RuntimeEnvSchema>;

export function parseRuntimeEnv(environment: NodeJS.ProcessEnv): RuntimeEnv {
  return RuntimeEnvSchema.parse(environment);
}
