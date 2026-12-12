"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CountUp } from "./CountUp";

export interface StatCardProps {
  label: string;
  value: number;
  format: (value: number) => string;
  hint?: ReactNode;
  icon: ReactNode;
  index: number;
  /** Coral treatment for numbers that need attention (pending, urgent). */
  urgent?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  format,
  hint,
  icon,
  index,
  urgent,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn("doc-panel doc-kpi doc-rise", className)}
      style={{ "--i": index } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="label-eyebrow">{label}</p>
        <span
          className={cn(
            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
            urgent
              ? "border-accent/30 bg-accent-soft text-accent-ink"
              : "border-primary/25 bg-primary-soft text-primary-ink"
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <p
        className={cn(
          "doc-kpi-value mt-3 text-[1.95rem] font-semibold leading-none",
          urgent && value > 0 ? "text-accent-ink" : "text-ink"
        )}
      >
        <CountUp value={value} format={format} label={`${label}: ${format(value)}`} />
      </p>
      {hint ? <p className="mt-2 text-xs leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}

export function StatCardSkeleton({ index }: { index: number }) {
  return (
    <div className="doc-panel doc-kpi doc-rise" style={{ "--i": index } as CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <span className="skeleton h-3 w-24 rounded" aria-hidden="true" />
        <span className="skeleton h-8 w-8 rounded-lg" aria-hidden="true" />
      </div>
      <span className="skeleton mt-4 block h-8 w-32 rounded" aria-hidden="true" />
      <span className="skeleton mt-3 block h-3 w-40 rounded" aria-hidden="true" />
    </div>
  );
}
