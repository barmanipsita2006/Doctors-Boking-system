import { useId, type CSSProperties } from "react";

export interface ChartPoint {
  label: string;
  count: number;
}

const W = 720;
const H = 264;
const PAD_L = 46;
const PAD_R = 14;
const PAD_T = 16;
const PAD_B = 40;
const TICKS = 4;

function axisMax(maxRaw: number): { max: number; step: number } {
  const rawStep = Math.max(maxRaw, 1) / TICKS;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = Math.ceil(rawStep / magnitude) * magnitude;
  return { max: step * TICKS, step };
}

function shortLabel(label: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(label)) {
    const day = label.slice(8, 10);
    const month = label.slice(5, 7);
    return `${day}/${month}`;
  }
  return label.length > 12 ? `${label.slice(0, 11)}…` : label;
}

/**
 * Hand-written SVG bar chart (no chart library in this bundle) with a
 * dashed trend polyline drawn over the bars. Every bar carries its own
 * `<title>` and the whole graphic is labelled with `role="img"` +
 * `aria-label`, so it reads sensibly without sight.
 */
export function BarSeriesChart({
  points,
  valueLabel,
  chartLabel,
  valueFormat = (value: number) => String(value),
}: {
  points: ChartPoint[];
  /** e.g. "appointments" — used in the accessible description. */
  valueLabel: string;
  chartLabel?: string;
  /** Axis/tick formatter (e.g. INR) — defaults to the raw number. */
  valueFormat?: (value: number) => string;
}) {
  const titleId = useId();
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const maxRaw = Math.max(...points.map((point) => point.count), 1);
  const { max, step } = axisMax(maxRaw);
  const total = points.reduce((sum, point) => sum + point.count, 0);
  const peak = points.reduce((best, point) => (point.count > best.count ? point : best), points[0]);

  const slot = plotW / Math.max(points.length, 1);
  const barW = Math.min(slot * 0.6, 34);

  const labelEvery = Math.max(1, Math.ceil(points.length / 7));

  const bars = points.map((point, index) => {
    const height = (point.count / max) * plotH;
    return {
      ...point,
      x: PAD_L + index * slot + (slot - barW) / 2,
      y: PAD_T + plotH - height,
      height,
      cx: PAD_L + index * slot + slot / 2,
      index,
    };
  });

  const trend = bars.map((bar) => `${bar.cx},${PAD_T + plotH - (bar.count / max) * plotH}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-[264px] w-full"
      role="img"
      aria-labelledby={titleId}
      preserveAspectRatio="xMidYMid meet"
    >
      <title id={titleId}>
        {chartLabel ?? `${valueLabel} over time`} — {points.length} points, {valueFormat(total)} total,{" "}
        {valueLabel} peak {peak ? `${valueFormat(peak.count)} on ${peak.label}` : "n/a"}
      </title>

      {/* grid + y axis */}
      {Array.from({ length: TICKS + 1 }).map((_, index) => {
        const value = step * index;
        const y = PAD_T + plotH - (value / max) * plotH;
        return (
          <g key={index}>
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={y}
              y2={y}
              stroke="rgb(var(--c-line))"
              strokeWidth={index === 0 ? 1 : 0.75}
              strokeDasharray={index === 0 ? undefined : "3 5"}
            />
            <text
              x={PAD_L - 8}
              y={y + 3.5}
              textAnchor="end"
              fontSize="10"
              fill="rgb(var(--c-muted))"
              fontFamily="var(--font-mono), monospace"
            >
              {valueFormat(value)}
            </text>
          </g>
        );
      })}

      {/* bars */}
      {bars.map((bar, index) => (
        <g key={bar.label + index}>
          <rect
            className="ops-bar"
            style={{ "--ops-i": index } as CSSProperties}
            x={bar.x}
            y={bar.y}
            width={barW}
            height={Math.max(bar.height, 1.5)}
            rx="3"
            fill="rgb(var(--c-primary))"
          >
            <title>{`${bar.label}: ${valueFormat(bar.count)} ${valueLabel}`}</title>
          </rect>
          {index % labelEvery === 0 ? (
            <text
              x={bar.cx}
              y={H - PAD_B + 16}
              textAnchor="middle"
              fontSize="10"
              fill="rgb(var(--c-muted))"
              fontFamily="var(--font-mono), monospace"
            >
              {shortLabel(bar.label)}
            </text>
          ) : null}
        </g>
      ))}

      {/* trend line */}
      <polyline
        className="ops-trend"
        points={trend}
        fill="none"
        stroke="rgb(var(--c-accent))"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        opacity={points.length > 1 ? 0.9 : 0}
      />

      <text
        x={PAD_L - 8}
        y={PAD_T - 5}
        textAnchor="end"
        fontSize="9"
        fill="rgb(var(--c-muted))"
        fontFamily="var(--font-mono), monospace"
      >
        count
      </text>
    </svg>
  );
}
