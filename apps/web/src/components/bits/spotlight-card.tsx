"use client";

import { useCallback, useRef } from "react";
import type {
  ElementType,
  HTMLAttributes,
  PointerEvent as ReactPointerEvent,
  ReactNode
} from "react";

export type SpotlightCardProps = Readonly<{
  as?: ElementType;
  spotlightColor?: string;
  spotlightSize?: number;
  hoverable?: boolean;
  children: ReactNode;
}> &
  Omit<HTMLAttributes<HTMLElement>, "children">;

/**
 * Translucent glass card with a cursor-tracking radial spotlight and hairline border glow.
 * Automatically adapts to light and dark themes via CSS custom properties.
 */
export function SpotlightCard({
  as: Tag = "div",
  spotlightColor = "var(--color-accent)",
  spotlightSize = 340,
  hoverable = true,
  className = "",
  children,
  onPointerMove,
  onPointerLeave,
  ...rest
}: SpotlightCardProps): ReactNode {
  const glowRef = useRef<HTMLSpanElement>(null);
  const edgeRef = useRef<HTMLSpanElement>(null);

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      onPointerMove?.(event);
      if (!hoverable) return;
      const glow = glowRef.current;
      const edge = edgeRef.current;
      if (glow === null || edge === null) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      glow.style.background = `radial-gradient(${spotlightSize}px circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, color-mix(in srgb, ${spotlightColor} 14%, transparent), transparent 72%)`;
      glow.style.opacity = "1";

      edge.style.background = `radial-gradient(${Math.round(spotlightSize * 0.7)}px circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, color-mix(in srgb, ${spotlightColor} 45%, transparent), transparent 70%)`;
      edge.style.opacity = "1";
    },
    [hoverable, onPointerMove, spotlightColor, spotlightSize]
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      onPointerLeave?.(event);
      if (glowRef.current !== null) glowRef.current.style.opacity = "0";
      if (edgeRef.current !== null) edgeRef.current.style.opacity = "0";
    },
    [onPointerLeave]
  );

  return (
    <Tag
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={[
        "glass-card relative isolate min-w-0 overflow-hidden rounded-3xl",
        hoverable ? "glass-card-hover motion-reduce:hover:translate-y-0" : "",
        className
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      <span
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-0 transition-opacity duration-300 motion-reduce:hidden"
      />
      {children}
      <span
        ref={edgeRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] rounded-[inherit] p-px opacity-0 transition-opacity duration-300 [-webkit-mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)] [-webkit-mask-composite:xor] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)] motion-reduce:hidden"
      />
    </Tag>
  );
}
