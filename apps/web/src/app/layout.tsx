import { Bricolage_Grotesque, Geist_Mono } from "next/font/google";
import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";

import "./globals.css";
import { accentChoiceStyle, accentDataAttribute } from "../lib/accent-style";
import { getStoredAccent } from "../lib/accent-server";
import { cardOpacityDataAttribute, cardOpacityStyle } from "../lib/card-opacity";
import { getStoredCardOpacity } from "../lib/card-opacity-server";
import { getStoredTheme } from "../lib/theme-server";
import { QueryProvider } from "../lib/query/provider";
import { SwipeToaster } from "../components/bits";
import { MockApiBoot } from "../mocks/MockApiBoot";

import { PrivacyProvider } from "../lib/privacy/privacy-context";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bricolage"
});

const geistMono = Geist_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist-mono"
});

export const metadata: Metadata = {
  title: "TreasuryOps",
  description: "Personal expense tracker"
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#06070b" }
  ]
};

export default async function RootLayout({
  children
}: Readonly<{ children: ReactNode }>): Promise<ReactNode> {
  const [theme, accent, cardOpacity] = await Promise.all([
    getStoredTheme(),
    getStoredAccent(),
    getStoredCardOpacity()
  ]);
  const accentStyle = accentChoiceStyle(accent);
  const opacityStyle = cardOpacityStyle(cardOpacity);
  const htmlStyle: CSSProperties | undefined =
    accentStyle === undefined && opacityStyle === undefined
      ? undefined
      : { ...accentStyle, ...opacityStyle };

  return (
    <html
      lang="en-IN"
      data-theme={theme ?? undefined}
      data-accent={accentDataAttribute(accent)}
      data-card-opacity={cardOpacityDataAttribute(cardOpacity)}
      style={htmlStyle}
      className={`${bricolage.variable} ${geistMono.variable}`}
    >
      {/* ColorZilla injects cz-shortcut-listen on body before React hydrates. */}
      <body suppressHydrationWarning className="bg-surface font-sans text-foreground antialiased">
        <QueryProvider>
          <PrivacyProvider>
            {children}
            <SwipeToaster theme={theme ?? "system"} />
            <MockApiBoot />
          </PrivacyProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
