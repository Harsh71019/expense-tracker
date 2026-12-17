"use client";

import { Laptop, LogOut, Shield, Smartphone } from "lucide-react";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { userErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";

import {
  useRevokeOtherSessions,
  useRevokeSession,
  useSessions,
  type ActiveSession
} from "../hooks/use-sessions";
import { formatIstDateTime, parseUserAgent } from "../model/formatters";

interface ActiveSessionsCardProps {
  readonly currentSessionId?: string | null;
  readonly currentSessionToken?: string | null;
}

function isCurrentSession(
  session: ActiveSession,
  currentSessionId: string | null | undefined,
  currentSessionToken: string | null | undefined
): boolean {
  if (
    currentSessionId !== null &&
    currentSessionId !== undefined &&
    session.id === currentSessionId
  ) {
    return true;
  }
  if (
    currentSessionToken !== null &&
    currentSessionToken !== undefined &&
    session.token === currentSessionToken
  ) {
    return true;
  }
  return false;
}

export function ActiveSessionsCard({
  currentSessionId = null,
  currentSessionToken = null
}: ActiveSessionsCardProps): ReactNode {
  const { data: sessions, isLoading, isError, refetch } = useSessions();
  const revokeSession = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();

  const sessionList = sessions ?? [];
  const otherSessionCount = sessionList.filter(
    (item) => !isCurrentSession(item, currentSessionId, currentSessionToken)
  ).length;

  async function handleRevoke(token: string): Promise<void> {
    try {
      await revokeSession.mutateAsync(token);
      toast.success("Session revoked");
    } catch (thrown: unknown) {
      toast.error(userErrorMessage(thrown, "Could not revoke that session."));
    }
  }

  async function handleRevokeOthers(): Promise<void> {
    try {
      await revokeOthers.mutateAsync();
      toast.success("Signed out of all other devices");
    } catch (thrown: unknown) {
      toast.error(userErrorMessage(thrown, "Could not revoke other sessions."));
    }
  }

  return (
    <SpotlightCard as="section" hoverable={false} className="flex h-full flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Devices &amp; access
          </p>
          <h2 className="mt-1 text-base font-bold tracking-tight text-foreground">
            Active sessions
          </h2>
        </div>
        <Shield className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      </div>

      {isLoading ? (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading active sessions">
          <div className="h-16 animate-pulse rounded-2xl bg-surface-muted/60" />
          <div className="h-16 animate-pulse rounded-2xl bg-surface-muted/40" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-expense/25 bg-expense/5 p-4 text-xs text-foreground-muted">
          <p>Could not load active sessions.</p>
          <Button type="button" variant="secondary" className="mt-3" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : sessionList.length === 0 ? (
        <p className="text-sm text-foreground-muted">No active sessions found.</p>
      ) : (
        <ul className="space-y-2.5">
          {sessionList.map((session) => {
            const current = isCurrentSession(session, currentSessionId, currentSessionToken);
            const parsed = parseUserAgent(session.userAgent);
            const DeviceIcon = parsed.deviceKind === "mobile" ? Smartphone : Laptop;
            const isRevokingThis =
              revokeSession.isPending && revokeSession.variables === session.token;

            return (
              <li
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/35 px-3.5 py-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-accent">
                    <DeviceIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-foreground">{parsed.label}</p>
                      {current ? (
                        <span className="rounded-full border border-income/25 bg-income/10 px-2 py-0.5 font-mono text-2xs font-semibold text-income">
                          Current
                        </span>
                      ) : null}
                    </div>
                    <p className="tnum mt-0.5 truncate font-mono text-2xs text-foreground-muted">
                      {session.ipAddress ?? "IP unavailable"} · Active{" "}
                      {formatIstDateTime(session.updatedAt)}
                    </p>
                  </div>
                </div>

                {current ? null : (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isRevokingThis || revokeOthers.isPending}
                    onClick={() => void handleRevoke(session.token)}
                    className="min-h-9 px-3 py-1.5 text-xs"
                  >
                    {isRevokingThis ? "Revoking…" : "Revoke"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {otherSessionCount > 0 ? (
        <div className="mt-auto border-t border-line pt-4">
          <Button
            type="button"
            variant="secondary"
            disabled={revokeOthers.isPending}
            onClick={() => void handleRevokeOthers()}
            className="gap-2 border-expense/30 bg-expense/5 text-expense hover:border-expense/50 hover:bg-expense/10 hover:text-expense"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {revokeOthers.isPending
              ? "Signing out other devices…"
              : `Sign out ${otherSessionCount} other ${otherSessionCount === 1 ? "device" : "devices"}`}
          </Button>
        </div>
      ) : null}
    </SpotlightCard>
  );
}
