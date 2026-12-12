import type { ReactNode } from "react";

import { pieWedges, type PieSlice } from "../model/pie-path";

type PieChartProps = Readonly<{
  slices: readonly PieSlice[];
  size: number;
}>;

export function PieChart({ slices, size }: PieChartProps): ReactNode {
  const wedges = pieWedges(slices, size);
  const center = size / 2;
  const innerRadius = Math.round(size * 0.3);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ overflow: "visible" }}
      className="mx-auto my-2 block h-auto max-w-full drop-shadow-md"
    >
      {wedges.map((wedge, index) => (
        <path key={`${wedge.color}-${index}`} d={wedge.path} fill={wedge.color} stroke="none" />
      ))}
      {wedges.length > 0 ? (
        <circle cx={center} cy={center} r={innerRadius} fill="var(--color-surface-elevated)" />
      ) : null}
    </svg>
  );
}
