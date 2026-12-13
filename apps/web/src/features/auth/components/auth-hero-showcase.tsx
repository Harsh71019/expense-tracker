"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

import type { AuroraStops } from "@/lib/aurora";
import type { Theme } from "@/lib/theme";

import { AUTH_HERO_SLIDES } from "../model/auth-hero-slides";

const ROTATE_INTERVAL_MS = 7000;

type AuthHeroShowcaseProps = Readonly<{
  initialIndex: number;
  initialTheme: Theme | null;
  auroraStops: AuroraStops;
}>;

function resolveIsLight(preference: Theme | null): boolean {
  if (preference === "light") return true;
  if (preference === "dark") return false;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return !window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function AuthHeroShowcase({
  initialIndex,
  initialTheme,
  auroraStops
}: AuthHeroShowcaseProps): ReactNode {
  const safeInitial =
    initialIndex >= 0 && initialIndex < AUTH_HERO_SLIDES.length ? initialIndex : 0;
  const [activeIndex, setActiveIndex] = useState(safeInitial);
  const [paused, setPaused] = useState(false);
  const [isLight, setIsLight] = useState(() => initialTheme === "light");

  // Keep in sync with client-side ThemeToggle and system color scheme changes
  useEffect(() => {
    const root = document.documentElement;
    const syncTheme = (): void => {
      const attr = root.dataset.theme;
      if (attr === "light") {
        setIsLight(true);
      } else if (attr === "dark") {
        setIsLight(false);
      } else {
        setIsLight(resolveIsLight(initialTheme));
      }
    };

    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    media?.addEventListener("change", syncTheme);
    return () => {
      observer.disconnect();
      media?.removeEventListener("change", syncTheme);
    };
  }, [initialTheme]);

  useEffect(() => {
    if (paused) return;
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % AUTH_HERO_SLIDES.length);
    }, ROTATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  const activeSlide = AUTH_HERO_SLIDES[activeIndex] ?? AUTH_HERO_SLIDES[0];
  const [stop0, stop1, stop2] = auroraStops;

  const auroraWashBackground = `radial-gradient(circle at 22% 24%, ${stop0} 0%, transparent 56%), radial-gradient(circle at 78% 36%, ${stop1} 0%, transparent 54%), radial-gradient(circle at 50% 68%, ${stop2} 0%, transparent 58%)`;

  return (
    <aside
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative m-3.5 hidden overflow-hidden rounded-3xl border border-line lg:block ${
        isLight ? "bg-[#f6f7fb]" : "bg-[#06070b]"
      }`}
      aria-label="TreasuryOps showcase"
    >
      {AUTH_HERO_SLIDES.map((slide, index) => {
        const isCurrent = index === activeIndex;
        const src = isLight ? slide.lightSrc : slide.darkSrc;
        return (
          <div
            key={slide.id}
            aria-hidden={!isCurrent}
            className={`absolute inset-0 transition-opacity duration-1000 ease-out motion-reduce:transition-none ${
              isCurrent ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <Image
              src={src}
              alt=""
              fill
              priority={index === safeInitial}
              sizes="50vw"
              className="object-cover object-center"
            />
          </div>
        );
      })}

      {/* Dynamic Aurora color tinting derived from active Aurora preset/custom stops */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          isLight ? "opacity-30 mix-blend-multiply" : "opacity-55 mix-blend-color"
        }`}
        style={{ backgroundImage: auroraWashBackground }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          isLight ? "opacity-20 mix-blend-soft-light" : "opacity-25 mix-blend-screen"
        }`}
        style={{ backgroundImage: auroraWashBackground }}
      />

      {/* Contrast scrim for bottom quote typography */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          isLight
            ? "bg-linear-to-t from-[#f6f7fb]/95 via-[#f6f7fb]/35 to-transparent"
            : "bg-linear-to-t from-black/85 via-black/20 to-transparent"
        }`}
      />

      <div className="absolute inset-x-8 bottom-8 z-10">
        {activeSlide !== undefined ? (
          <div key={activeSlide.id} className="animate-fade-in">
            <p className="font-mono text-4xl leading-none font-bold text-accent">&ldquo;</p>
            <p
              className={`mt-3 max-w-md text-2xl leading-snug font-semibold tracking-tight ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              {activeSlide.quote}
            </p>
            <p className={`mt-3 font-mono text-xs ${isLight ? "text-slate-600" : "text-white/70"}`}>
              — {activeSlide.caption}
            </p>
          </div>
        ) : null}

        <div className="mt-6 flex items-center gap-2" role="tablist" aria-label="Showcase slides">
          {AUTH_HERO_SLIDES.map((slide, index) => {
            const isCurrent = index === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Show slide ${index + 1}: ${slide.caption}`}
                onClick={() => setActiveIndex(index)}
                className={`h-1.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isCurrent
                    ? "w-7 bg-accent"
                    : isLight
                      ? "w-2 bg-slate-900/25 hover:bg-slate-900/50"
                      : "w-2 bg-white/30 hover:bg-white/55"
                }`}
              />
            );
          })}
        </div>
      </div>
    </aside>
  );
}
