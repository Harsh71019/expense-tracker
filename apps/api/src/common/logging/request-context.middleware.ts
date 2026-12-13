import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";

import { LoggingContextService } from "./logging-context.service.js";

const VALID_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{1,128}$/;

export function resolveRequestId(rawHeader: unknown): string {
  if (typeof rawHeader === "string" && VALID_REQUEST_ID_PATTERN.test(rawHeader)) {
    return rawHeader;
  }
  return crypto.randomUUID();
}

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(private readonly context: LoggingContextService) {}

  use(request: Request, response: Response, next: NextFunction): void {
    const reqId = resolveRequestId(request.headers["x-request-id"]);
    request.headers["x-request-id"] = reqId;
    response.setHeader("x-request-id", reqId);
    this.context.run({ reqId }, next);
  }
}
