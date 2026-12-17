import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ActiveSession } from "../hooks/use-sessions";
import { ActiveSessionsCard } from "./active-sessions-card";

const mocks = vi.hoisted(
  (): {
    sessions: ActiveSession[];
    revokeSession: ReturnType<typeof vi.fn>;
    revokeOthers: ReturnType<typeof vi.fn>;
    toastError: ReturnType<typeof vi.fn>;
    toastSuccess: ReturnType<typeof vi.fn>;
  } => ({
    sessions: [],
    revokeSession: vi.fn(),
    revokeOthers: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn()
  })
);

vi.mock("../hooks/use-sessions", () => ({
  useSessions: () => ({
    data: mocks.sessions,
    isLoading: false,
    isError: false,
    refetch: vi.fn()
  }),
  useRevokeSession: () => ({
    mutateAsync: mocks.revokeSession,
    isPending: false,
    variables: undefined
  }),
  useRevokeOtherSessions: () => ({
    mutateAsync: mocks.revokeOthers,
    isPending: false
  })
}));

vi.mock("@/lib/toast", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess }
}));

describe("ActiveSessionsCard", () => {
  beforeEach(() => {
    mocks.sessions = [
      {
        id: "sess-1",
        token: "tok-1",
        ipAddress: "127.0.0.1",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0.0.0 Safari/537.36",
        createdAt: new Date("2026-12-10T09:00:00.000Z"),
        updatedAt: new Date("2026-12-17T12:00:00.000Z"),
        expiresAt: new Date("2027-01-10T09:00:00.000Z")
      },
      {
        id: "sess-2",
        token: "tok-2",
        ipAddress: "192.168.0.42",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1",
        createdAt: new Date("2026-12-14T18:30:00.000Z"),
        updatedAt: new Date("2026-12-16T20:15:00.000Z"),
        expiresAt: new Date("2027-01-14T18:30:00.000Z")
      }
    ];
    mocks.revokeSession.mockReset();
    mocks.revokeOthers.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
  });

  it("marks the current session and revokes other sessions", async () => {
    const user = userEvent.setup();
    mocks.revokeSession.mockResolvedValue(undefined);
    mocks.revokeOthers.mockResolvedValue(undefined);

    render(<ActiveSessionsCard currentSessionId="sess-1" currentSessionToken="tok-1" />);

    expect(screen.getByText("Chrome on macOS")).toBeInTheDocument();
    expect(screen.getByText("Current")).toBeInTheDocument();
    expect(screen.getByText("Safari on iOS")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Revoke" }));
    expect(mocks.revokeSession).toHaveBeenCalledWith("tok-2");

    await user.click(screen.getByRole("button", { name: "Sign out 1 other device" }));
    expect(mocks.revokeOthers).toHaveBeenCalledTimes(1);
  });
});
