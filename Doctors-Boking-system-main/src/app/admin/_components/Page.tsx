import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";

export interface PageProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  /** `max-w` override for dense table pages. */
  wide?: boolean;
}

/**
 * Page shell: entrance animation (`.ops-page`, reduced-motion safe),
 * one `<h1>` per route, optional action cluster.
 */
export function Page({ eyebrow, title, description, actions, children, wide = true }: PageProps) {
  return (
    <div className={cn("ops-page space-y-6", wide ? "mx-auto max-w-[1440px]" : "mx-auto max-w-5xl")}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow ? <p className="label-eyebrow">{eyebrow}</p> : null}
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            {title}
          </h1>
          {description ? (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export interface PanelProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Removes the body's top padding (tables provide their own). */
  flush?: boolean;
}

/** Rounded-card panel used for every console section. */
export function Panel({ title, description, actions, children, className, flush }: PanelProps) {
  return (
    <section className={cn("card p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold tracking-tight text-ink">{title}</h2>
          {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className={flush ? "mt-4" : "mt-4 space-y-4"}>{children}</div>
    </section>
  );
}

/** Consistent loading / error / empty handling for a panel body. */
export function PanelBody({
  isLoading,
  error,
  onRetry,
  empty,
  children,
}: {
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty?: ReactNode;
  children: ReactNode;
}) {
  if (isLoading) return <SkeletonList />;
  if (error) return <ErrorSlot error={error} onRetry={onRetry} />;
  if (empty) return <>{empty}</>;
  return <>{children}</>;
}

function ErrorSlot({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return <ErrorState error={error} onRetry={onRetry} />;
}

function SkeletonList() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20 rounded-pill" />
        </div>
      ))}
    </div>
  );
}
