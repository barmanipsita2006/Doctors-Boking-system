import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import type { Tone } from "../../lib/format";

export type BadgeVariant = Tone | "success" | "outline";

const VARIANTS: Record<BadgeVariant, string> = {
  primary: "bg-primary-soft text-primary-ink border-primary/25",
  accent: "bg-accent-soft text-accent-ink border-accent/30",
  marigold: "bg-marigold-soft text-marigold-ink border-marigold/35",
  neutral: "bg-surface-2 text-muted border-line",
  success: "bg-primary-soft text-primary-ink border-primary/25",
  outline: "bg-transparent text-ink border-line",
};

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}

export function Badge({ variant = "neutral", children, className, icon }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-medium tracking-tight",
        VARIANTS[variant],
        className
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <Badge variant="primary" className="gap-1">
      <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden="true">
        <path
          fill="currentColor"
          d="M8 0l2 1.4 2.4-.3.9 2.3 2 1.4-.8 2.3.8 2.3-2 1.4-.9 2.3-2.4-.3L8 16l-2-1.4-2.4.3-.9-2.3-2-1.4.8-2.3-.8-2.3 2-1.4.9-2.3L6 1.4z"
        />
        <path fill="none" stroke="var(--c-surface)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" d="M5 8.2l2 2 4-4.4" />
      </svg>
      Verified
    </Badge>
  );
}
