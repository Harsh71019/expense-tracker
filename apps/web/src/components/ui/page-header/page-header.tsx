import type { ReactNode } from "react";

import { BlurText } from "@/components/bits";

const titleClasses = {
  default: "text-2xl sm:text-3xl",
  compact: "text-xl sm:text-2xl"
} as const;

export type PageHeaderSize = keyof typeof titleClasses;

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  size = "default"
}: Readonly<{
  eyebrow: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  size?: PageHeaderSize;
}>): ReactNode {
  return (
    <header className="flex flex-col gap-4 pb-1 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="inline-flex items-center gap-2 font-mono text-2xs font-semibold tracking-[0.16em] text-accent uppercase">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
          {eyebrow}
        </p>
        <h1 className={`mt-1.5 font-semibold tracking-tight text-foreground ${titleClasses[size]}`}>
          <BlurText text={title} />
        </h1>
        {description === undefined ? null : (
          <div className="mt-1.5 max-w-xl text-sm text-foreground-muted">{description}</div>
        )}
      </div>
      {action === undefined ? null : <div className="w-full shrink-0 sm:w-auto">{action}</div>}
    </header>
  );
}
