import Image from "next/image";
import { IndianRupee } from "lucide-react";
import type { ReactNode } from "react";

import { Aurora, GradientText, SpotlightCard } from "@/components/bits";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getStoredTheme } from "@/lib/theme-server";

export default async function AuthLayout({
  children
}: Readonly<{ children: ReactNode }>): Promise<ReactNode> {
  const theme = await getStoredTheme();

  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-surface lg:grid lg:grid-cols-2">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[70vh] opacity-55"
        aria-hidden="true"
      >
        <Aurora
          colorStops={["#4f8dff", "#2dd4a0", "#9b7bff"]}
          amplitude={0.9}
          blend={0.6}
          speed={0.45}
          lightMode={theme === "light"}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, transparent 0%, color-mix(in srgb, var(--color-surface) 50%, transparent) 55%, var(--color-surface) 100%)"
          }}
        />
      </div>

      <div className="absolute top-[max(1.25rem,env(safe-area-inset-top,0px))] right-[max(1.25rem,env(safe-area-inset-right,0px))] z-20">
        <ThemeToggle current={theme} compact />
      </div>

      <main className="auth-safe-area relative flex min-h-dvh items-center justify-center overflow-hidden animate-fade-in">
        <div className="relative w-full max-w-md">
          <SpotlightCard
            spotlightColor="var(--color-chart-1)"
            spotlightSize={400}
            className="p-6 sm:p-8"
          >
            <div className="mb-8 flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line-strong bg-surface-elevated text-accent shadow-glow">
                <IndianRupee className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
              </span>
              <div>
                <GradientText className="text-lg font-bold tracking-[0.14em] uppercase">
                  treasury.ops
                </GradientText>
                <p className="mt-0.5 font-mono text-2xs font-semibold tracking-[0.18em] text-foreground-muted uppercase">
                  Personal ledger
                </p>
              </div>
            </div>

            {children}
          </SpotlightCard>

          <p className="mt-8 text-center font-mono text-2xs text-foreground-muted">
            Protected by end-to-end encryption · India (INR)
          </p>
        </div>
      </main>

      <aside
        className="relative m-3.5 hidden overflow-hidden rounded-3xl lg:block"
        aria-hidden="true"
      >
        <Image
          src="/images/login-ledger-hero.png"
          alt=""
          fill
          priority
          sizes="50vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute inset-x-8 bottom-8">
          <p className="font-mono text-4xl leading-none font-bold text-accent">&ldquo;</p>
          <p className="mt-3 max-w-md text-2xl leading-snug font-semibold tracking-tight text-white">
            Every rupee accounted for. Clarity you can see at a glance.
          </p>
          <p className="mt-3 font-mono text-xs text-white/70">— Your money, organized</p>
        </div>
      </aside>
    </div>
  );
}
