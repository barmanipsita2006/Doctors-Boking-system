"use client";

import { useEffect } from "react";
import { RefreshCw, Home, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MaintenanceScreen } from "@/components/MaintenanceScreen";
import { getErrorCode, friendlyMessage } from "@/lib/errors";

/**
 * Route-level error boundary for every patient page (App Router `error.tsx`).
 * A `MAINTENANCE` failure is escalated to the dedicated takeover screen;
 * everything else gets an honest message plus retry / go-home.
 */
export default function PatientError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("MediAI patient route error", error);
  }, [error]);

  if (getErrorCode(error) === "MAINTENANCE") return <MaintenanceScreen />;

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
        <TriangleAlert className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="label-eyebrow mt-5">Something broke</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
        This screen hit a snag
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted" role="alert">
        {friendlyMessage(error, "The page could not be rendered. Your data is safe.")}
      </p>
      {error.digest ? (
        <p className="tabular mt-2 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-muted">
          ref {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        <Button onClick={reset} iconLeft={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
          Try again
        </Button>
        <Button
          variant="secondary"
          onClick={() => window.location.assign("/")}
          iconLeft={<Home className="h-4 w-4" aria-hidden="true" />}
        >
          Go home
        </Button>
      </div>
    </div>
  );
}
