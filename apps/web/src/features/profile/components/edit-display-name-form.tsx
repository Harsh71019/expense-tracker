"use client";

import { UserProfileUpdateSchema, type UserProfile } from "@treasury-ops/shared";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { userErrorMessage, ValidationError } from "@/lib/errors";
import { toast } from "@/lib/toast";

import { useProfile, useUpdateProfile } from "../hooks/use-profile";

type EditDisplayNameFormProps = Readonly<{ initialProfile: UserProfile | null }>;

export function EditDisplayNameForm({ initialProfile }: EditDisplayNameFormProps): ReactNode {
  const { data: profile } = useProfile(initialProfile);
  const update = useUpdateProfile();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");
  const [error, setError] = useState<string | null>(null);

  if (profile === null || profile === undefined) {
    return null;
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = UserProfileUpdateSchema.safeParse({ displayName });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid name");
      return;
    }
    setError(null);
    try {
      const updated = await update.mutateAsync(parsed.data);
      setDisplayName(updated.displayName);
      toast.success("Profile updated");
    } catch (thrown: unknown) {
      if (thrown instanceof ValidationError) {
        setError(thrown.fields[0]?.message ?? thrown.message);
      } else {
        toast.error(userErrorMessage(thrown, "Could not update your profile."));
      }
    }
  }

  const unchanged = displayName === profile.displayName;

  return (
    <SpotlightCard
      as="section"
      hoverable={false}
      className="flex h-full flex-col justify-between gap-5 p-5 sm:p-6"
    >
      <div>
        <header className="pb-2">
          <p className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
            Profile details
          </p>
          <h2 className="mt-1 text-base font-bold tracking-tight text-foreground">
            Display name &amp; region
          </h2>
        </header>

        <form onSubmit={submit} className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              id="display-name"
              label="Display name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={100}
              className="min-h-11 text-base sm:text-sm"
            />
            {error === null ? null : (
              <span
                role="alert"
                aria-live="polite"
                className="mt-1.5 inline-block rounded-lg border border-expense/25 bg-expense/10 px-2.5 py-0.5 font-mono text-2xs text-expense"
              >
                {error}
              </span>
            )}
          </div>
          <Button
            type="submit"
            disabled={update.isPending || unchanged || displayName.trim() === ""}
          >
            {update.isPending ? "Saving…" : "Save Changes"}
          </Button>
        </form>
      </div>

      <div className="rounded-2xl border border-line bg-surface-muted/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-foreground">Ledger region</span>
          <span className="font-mono text-2xs text-foreground-muted">
            {profile.locale} · {profile.timezone} · INR (₹)
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-foreground-muted">
          All monthly rollups, recurring schedules, and statement dates are anchored to Indian
          Standard Time (IST) in integer paise.
        </p>
      </div>
    </SpotlightCard>
  );
}
