import { useId, type CSSProperties } from "react";

export interface DonutSlice {
  name: string;
  count: number;
}

const PALETTE = [
  "rgb(var(--c-primary))",
  "rgb(var(--c-marigold))",
  "rgb(var(--c-accent))",
  "#5E9E7B",
  "#C9A227",
  "#E58A7E",
  "#7C9A6E",
  "#B4713A",
];

/**
 * Specialty distribution donut — hand-rolled SVG arcs (`stroke-dasharray`),
 * animated segment-by-segment (skipped under reduced motion), with a legend
 * that doubles as the accessible table of values.
 */
export function DonutChart({
  slices,
  chartLabel = "Distribution by specialty",
  unitLabel = "specialties",
}: {
  slices: DonutSlice[];
  chartLabel?: string;
  /** Plural noun for the accessible title, e.g. "statuses". */
  unitLabel?: string;
}) {
  const titleId = useId();
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);

  const R = 60;
  const SW = 26;
  const CIRC = 2 * Math.PI * R;

  let cumulative = 0;
  const segments = slices.map((slice, index) => {
    const fraction = total > 0 ? slice.count / total : 0;
    const length = fraction * CIRC;
    const segment = {
      key: `${slice.name}-${index}`,
      name: slice.name,
      count: slice.count,
      pct: fraction * 100,
      dashArray: `${length} ${Math.max(CIRC - length, 0)}`,
      dashOffset: -cumulative,
      color: PALETTE[index % PALETTE.length],
      index,
    };
    cumulative += length;
    return segment;
  });

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
      <div className="relative h-44 w-44 shrink-0">
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full"
          role="img"
          aria-labelledby={titleId}
        >
          <title id={titleId}>
            {chartLabel}: {total} total across {slices.length} specialties
          </title>
          <g
            className="ops-donut"
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          >
            <circle
              cx="80"
              cy="80"
              r={R}
              fill="none"
              stroke="rgb(var(--c-surface-2))"
              strokeWidth={SW}
            />
            {segments.map((segment) => (
              <circle
                key={segment.key}
                className="ops-donut-seg"
                style={{ "--ops-i": segment.index } as CSSProperties}
                cx="80"
                cy="80"
                r={R}
                fill="none"
                stroke={segment.color}
                strokeWidth={SW}
                strokeDasharray={segment.dashArray}
                strokeDashoffset={segment.dashOffset}
                strokeOpacity={0.92}
              >
                <title>{`${segment.name}: ${segment.count} (${segment.pct.toFixed(1)}%)`}</title>
              </circle>
            ))}
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="ops-num font-display text-2xl font-semibold leading-none text-ink">
            {total}
          </span>
          <span className="ops-mono mt-1 text-[0.6rem] uppercase tracking-[0.16em] text-muted">
            total
          </span>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-2" role="list">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: segment.color }}
                aria-hidden="true"
              />
              <span className="truncate text-sm text-ink">{segment.name}</span>
            </span>
            <span className="ops-num shrink-0 text-xs text-muted">
              {segment.count} · {segment.pct.toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
