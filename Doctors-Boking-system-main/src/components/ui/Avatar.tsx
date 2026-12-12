import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import { initials } from "../../lib/format";

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  /** Decorative avatars next to a visible name should pass false. */
  meaningful?: boolean;
}

const SIZES = {
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl",
} as const;

/** Initials on a tinted disc — no stock photography anywhere in the app. */
export function Avatar({ name, src, size = "md", className, meaningful = false }: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={meaningful ? name : ""}
        aria-hidden={meaningful ? undefined : true}
        className={cn(
          "shrink-0 rounded-full border border-line object-cover",
          SIZES[size],
          className
        )}
      />
    );
  }
  return (
    <span
      role={meaningful ? "img" : undefined}
      aria-label={meaningful ? name : undefined}
      aria-hidden={meaningful ? undefined : true}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary-soft font-display font-semibold text-primary-ink",
        SIZES[size],
        className
      )}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarGroup({ children }: { children: ReactNode }) {
  return <div className="flex items-center -space-x-2">{children}</div>;
}
