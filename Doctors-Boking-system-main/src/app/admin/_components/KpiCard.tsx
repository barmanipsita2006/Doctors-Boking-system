"use client";

import type { CSSProperties, ReactNode } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { useCountUp } from "../_lib/hooks";

export interface KpiCardProps {
  label: string;
  /** `undefined` → loading, `null` → the API didn't report this metric. */
  value?: number | null;
  format?: (value: number) => string;
  hint?: ReactNode;
  icon?: ReactNode;
  /** Left accent bar colour (coral = urgent, marigold = pending, forest = healthy). */
  accent?: string;
}

/**
 * KPI card with a reduced-motion-safe count-up: values animate once on load
 * (rAF), jump straight to the number for anyone who prefers reduced motion,
 * and render an em dash when the API doesn't send the metric — no invented
 * figures.
 */
export function KpiCard({
  label,
  value,
  format = (number) => String(number),
  hint,
  icon,
  accent = "rgb(var(--c-primary))",
}: KpiCardProps) {
  const animated = useCountUp(value ?? null);

  return (
    <div className="ops-kpi card p-5" style={{ "--ops-kpi-accent": accent } as CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <p className="label-eyebrow">{label}</p>
        {icon ? (
          <span className="text-muted" aria-hidden="true">
            {icon}
          </span>
        ) : null}
      </div>

      {value === undefined ? (
        <Skeleton className="mt-3.5 h-9 w-24" />
      ) : (
        <p className="ops-num mt-3.5 font-display text-[1.85rem] font-semibold leading-none tracking-tight text-ink">
          {value === null ? <span className="text-muted">—</span> : format(animated ?? 0)}
        </p>
      )}

      {hint ? <p className="mt-2 text-xs leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}
