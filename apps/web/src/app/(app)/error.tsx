"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

export default function AppSegmentError({
  error,
  reset
}: Readonly<{ error: Error & { digest?: string }; reset: () => void }>): ReactNode {
  const [reqId, setReqId] = useState<string | null>(null);

  useEffect(() => {
    const eventId = Sentry.captureException(error, { tags: { boundary: "app-segment" } });
    setReqId(typeof eventId === "string" ? eventId.slice(0, 6) : null);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4 sm:p-6">
      <div className="glass-card w-full max-w-md space-y-5 rounded-3xl p-6 text-center sm:p-8">
        <div className="space-y-1.5">
          <p className="font-mono text-2xs font-semibold tracking-[0.16em] text-expense uppercase">
            View error
          </p>
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            Something went wrong loading this view
          </h1>
          <p className="text-sm text-foreground-muted">
            Your ledger and navigation are intact. Retry this view or return to the dashboard.
          </p>
          {reqId === null ? null : (
            <p className="pt-1 font-mono text-xs text-foreground-muted">ref {reqId}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-surface-muted/60 px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-line-strong hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
