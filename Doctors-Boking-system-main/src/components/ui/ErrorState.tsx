import { AlertOctagon, RefreshCw } from "lucide-react";
import { Button } from "./Button";
import { getErrorCode, friendlyMessage, type ApiErrorCode } from "../../lib/errors";

export interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
  /** Compact variant for cards / panels. */
  compact?: boolean;
}

/**
 * Failure state with the machine code surfaced (e.g. `RATE_LIMITED`) plus a
 * retry affordance. Announced as an alert for screen readers.
 */
export function ErrorState({ error, onRetry, title, compact = false }: ErrorStateProps) {
  const code = getErrorCode(error) as ApiErrorCode | null;
  const message = friendlyMessage(error);
  const heading = title ?? "That didn't work";

  return (
    <div
      role="alert"
      className={
        compact
          ? "flex flex-col items-start gap-2 rounded-card border border-accent/30 bg-accent-soft/60 px-4 py-3"
          : "card flex flex-col items-center gap-3 px-6 py-10 text-center"
      }
    >
      <span
        className={
          compact
            ? "text-accent-ink"
            : "flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent-ink"
        }
      >
        <AlertOctagon className={compact ? "h-5 w-5" : "h-5 w-5"} aria-hidden="true" />
      </span>
      <div className={compact ? "min-w-0" : "max-w-md space-y-1"}>
        <p className="text-sm font-semibold text-ink">{compact ? message : heading}</p>
        {!compact ? <p className="text-sm text-muted">{message}</p> : null}
        {code ? (
          <p className="tabular mt-1 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-muted">
            {code}
          </p>
        ) : null}
      </div>
      {onRetry ? (
        <Button variant="secondary" size={compact ? "sm" : "md"} onClick={onRetry} iconLeft={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
