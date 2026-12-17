import { QueryClient } from "@tanstack/react-query";

import { AppError, AuthError, ConflictError, PermissionError, ValidationError } from "../errors";

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (
    error instanceof AuthError ||
    error instanceof PermissionError ||
    error instanceof ConflictError ||
    error instanceof ValidationError
  ) {
    return false;
  }
  if (
    error instanceof AppError &&
    error.context.status !== undefined &&
    error.context.status >= 400 &&
    error.context.status < 500
  ) {
    return false;
  }
  return failureCount < 2;
}

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 60_000, retry: shouldRetryQuery, refetchOnWindowFocus: true },
      mutations: { retry: 0 }
    }
  });
}
