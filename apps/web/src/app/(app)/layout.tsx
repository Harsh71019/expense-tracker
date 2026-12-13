import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { getSession } from "@/lib/api/session";
import { resolveAuroraStops } from "@/lib/aurora";
import { getStoredAurora } from "@/lib/aurora-server";
import { getStoredTheme } from "@/lib/theme-server";

export default async function AppLayout({
  children
}: Readonly<{ children: ReactNode }>): Promise<ReactNode> {
  const [session, theme, aurora] = await Promise.all([
    getSession(),
    getStoredTheme(),
    getStoredAurora()
  ]);
  if (session === null) {
    redirect("/login");
  }

  return (
    <>
      <a
        href="#main-content"
        className="fixed top-2 left-2 z-[60] -translate-y-20 rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-transform duration-150 focus:translate-y-0"
      >
        Skip to content
      </a>
      <AppShell email={session.user.email} theme={theme} auroraStops={resolveAuroraStops(aurora)}>
        {children}
      </AppShell>
    </>
  );
}
