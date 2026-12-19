export const PINO_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'res.headers["set-cookie"]',
  "req.body.password",
  "req.body.currentPassword",
  "req.body.newPassword",
  "req.body.description",
  "resBody.key",
  "*.password",
  "*.secret",
  "*.token",
  "*.apiKey",
  "*.description"
] as const;
