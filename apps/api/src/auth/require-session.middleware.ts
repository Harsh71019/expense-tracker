import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";

import type { AuthService } from "./auth.service.js";

/**
 * Raw Express middleware (not a Nest guard) for routes mounted directly on
 * the underlying HTTP adapter rather than through a Nest controller — Bull
 * Board's router, same as Better Auth's own handler. AuthGuard can't apply
 * here since there's no Nest execution context; this does the same session
 * check by hand and emits RFC 7807 problem+json responses on failure.
 */
export function requireSession(auth: AuthService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const session = await auth.auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (session === null) {
        res
          .status(401)
          .type("application/problem+json")
          .send({
            type: "about:blank",
            title: "Unauthorized",
            status: 401,
            detail: "Authentication required.",
            message: "Authentication required.",
            instance: req.originalUrl,
            code: "auth.unauthenticated",
            reqId:
              typeof res.getHeader("x-request-id") === "string"
                ? res.getHeader("x-request-id")
                : "unknown",
            timestamp: new Date().toISOString(),
            retryable: false,
            errors: null
          });
        return;
      }
      next();
    } catch {
      res
        .status(503)
        .type("application/problem+json")
        .send({
          type: "about:blank",
          title: "Service Unavailable",
          status: 503,
          detail: "Authentication service is temporarily unavailable.",
          message: "Authentication service is temporarily unavailable.",
          instance: req.originalUrl,
          code: "common.dependency_unavailable",
          reqId:
            typeof res.getHeader("x-request-id") === "string"
              ? res.getHeader("x-request-id")
              : "unknown",
          timestamp: new Date().toISOString(),
          retryable: true,
          errors: null
        });
    }
  };
}
