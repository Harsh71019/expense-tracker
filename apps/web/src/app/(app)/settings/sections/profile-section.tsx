import type { ReactNode } from "react";

import { SignOutButton } from "@/features/auth";
import {
  ActiveSessionsCard,
  ChangePasswordCard,
  DataExportCard,
  EditDisplayNameForm,
  ProfileSummary,
  RecentActivityCard,
  SetupChecklistCard
} from "@/features/profile";
import { getProfile } from "@/features/profile/server/get-profile";
import { getProfileActivity } from "@/features/profile/server/get-profile-activity";
import { getProfileOverview } from "@/features/profile/server/get-profile-overview";
import { getSession } from "@/lib/api/session";

export async function ProfileSection(): Promise<ReactNode> {
  const [session, profile, overview, activity] = await Promise.all([
    getSession(),
    getProfile(),
    getProfileOverview(),
    getProfileActivity()
  ]);

  const email = session?.user.email ?? "";
  const emailVerified = session?.user.emailVerified ?? false;
  const memberSince = session?.user.createdAt ?? profile?.createdAt ?? null;

  return (
    <div className="space-y-4">
      <ProfileSummary
        profile={profile}
        overview={overview}
        email={email}
        emailVerified={emailVerified}
        memberSince={memberSince}
        action={<SignOutButton />}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <EditDisplayNameForm initialProfile={profile} />
        <SetupChecklistCard setup={overview?.setup ?? null} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ChangePasswordCard />
        <ActiveSessionsCard
          currentSessionId={session?.session?.id ?? null}
          currentSessionToken={session?.session?.token ?? null}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <DataExportCard />
        <RecentActivityCard initialPage={activity} />
      </div>
    </div>
  );
}
