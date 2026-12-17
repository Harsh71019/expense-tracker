"use client";

import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/features/auth";
import { userErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";

import { useChangePassword } from "../hooks/use-sessions";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export function ChangePasswordCard(): ReactNode {
  const changePassword = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);

    if (currentPassword.length === 0) {
      setError("Enter your current password.");
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
      setError(
        `New password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (currentPassword === newPassword) {
      setError("New password must be different from your current password.");
      return;
    }

    try {
      await changePassword.mutateAsync({
        currentPassword,
        newPassword,
        revokeOtherSessions
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    } catch (thrown: unknown) {
      const message = userErrorMessage(thrown, "Could not update your password.");
      setError(message);
      toast.error(message);
    }
  }

  const canSubmit =
    !changePassword.isPending &&
    currentPassword.length > 0 &&
    newPassword.length >= MIN_PASSWORD_LENGTH &&
    confirmPassword.length > 0;

  return (
    <SpotlightCard as="section" hoverable={false} className="flex h-full flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Account security
          </p>
          <h2 className="mt-1 text-base font-bold tracking-tight text-foreground">
            Change password
          </h2>
        </div>
        <LockKeyhole className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      </div>

      <form onSubmit={submit} className="flex flex-1 flex-col gap-3.5" noValidate>
        <PasswordField
          id="current-password"
          label="Current password"
          value={currentPassword}
          autoComplete="current-password"
          onChange={setCurrentPassword}
          isInvalid={error !== null}
        />

        <PasswordField
          id="new-password"
          label="New password"
          value={newPassword}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={MAX_PASSWORD_LENGTH}
          onChange={setNewPassword}
          isInvalid={error !== null}
        />

        <PasswordField
          id="confirm-password"
          label="Confirm new password"
          value={confirmPassword}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={MAX_PASSWORD_LENGTH}
          onChange={setConfirmPassword}
          isInvalid={error !== null}
        />

        <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-foreground-muted">
          <input
            type="checkbox"
            checked={revokeOtherSessions}
            onChange={(event) => setRevokeOtherSessions(event.target.checked)}
            className="h-4 w-4 rounded border-border accent-accent"
          />
          <span>Sign out all other devices after changing password</span>
        </label>

        {error === null ? null : (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-lg border border-expense/25 bg-expense/10 px-3 py-2 font-mono text-2xs text-expense"
          >
            {error}
          </p>
        )}

        <div className="mt-auto pt-1">
          <Button type="submit" disabled={!canSubmit}>
            {changePassword.isPending ? "Updating…" : "Update password"}
          </Button>
        </div>
      </form>
    </SpotlightCard>
  );
}
