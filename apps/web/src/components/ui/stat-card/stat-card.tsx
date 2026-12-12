import type { ElementType, HTMLAttributes, ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";

const paddingClasses = {
  xs: "p-4 sm:p-5",
  sm: "p-4.5 sm:p-5",
  md: "p-5"
} as const;

type StatCardProps = Readonly<{
  as?: ElementType;
  hoverable?: boolean;
  padding?: keyof typeof paddingClasses;
  spotlightColor?: string;
  children: ReactNode;
}> &
  Omit<HTMLAttributes<HTMLElement>, "children">;

export function StatCard({
  as = "article",
  hoverable = true,
  padding = "md",
  spotlightColor = "var(--color-accent)",
  className,
  children,
  ...props
}: StatCardProps): ReactNode {
  return (
    <SpotlightCard
      as={as}
      hoverable={hoverable}
      spotlightColor={spotlightColor}
      className={[paddingClasses[padding], className ?? ""].filter(Boolean).join(" ")}
      {...props}
    >
      {children}
    </SpotlightCard>
  );
}

export function StatCardLabel({
  className,
  children
}: Readonly<{ className?: string; children: ReactNode }>): ReactNode {
  return (
    <p
      className={[
        "font-mono text-2xs font-bold tracking-[0.14em] text-foreground-muted uppercase",
        className ?? ""
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </p>
  );
}

export function StatCardValue({
  className,
  children
}: Readonly<{ className?: string; children: ReactNode }>): ReactNode {
  return (
    <p
      className={[
        "tnum mt-2.5 font-mono text-3xl font-bold tracking-tight text-foreground",
        className ?? ""
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </p>
  );
}
