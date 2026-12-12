import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

export type MeterTone = "primary" | "marigold" | "accent";

const COLORS: Record<MeterTone, string> = {
  primary: "rgb(var(--c-primary))",
  marigold: "rgb(var(--c-marigold))",
  accent: "rgb(var(--c-accent))",
};

/**
 * Horizontal meter bar (CSS width + one-shot grow animation, reduced-motion
 * safe). The wrapper is `role="img"` so the value is announced once instead
 * of on every animation frame.
 */
export function MeterBar({
  percent,
  valueText,
  tone = "primary",
  ariaLabel,
  index = 0,
  className,
}: {
  percent: number;
  valueText: string;
  tone?: MeterTone;
  ariaLabel: string;
  index?: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className="h-2 min-w-[4.5rem] w-full max-w-[9rem] overflow-hidden rounded-pill bg-surface-2"
        role="img"
        aria-label={ariaLabel}
      >
        <div
          className="ops-meter-fill h-full rounded-pill"
          style={
            {
              "--w": `${clamped}%`,
              "--ops-i": index,
              background: COLORS[tone],
            } as CSSProperties
          }
        />
      </div>
      <span className="ops-num shrink-0 text-xs text-muted">{valueText}</span>
    </div>
  );
}
