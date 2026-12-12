export const PINO_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.body.password",
  "req.body.description",
  "resBody.key",
  "*.password",
  "*.secret",
  "*.token",
  "*.apiKey",
  "*.description"
] as const;
