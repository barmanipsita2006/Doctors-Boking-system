import { useCallback, useState } from "react";
import { Phone, RefreshCw, Stethoscope } from "lucide-react";
import { Button, Spinner } from "./ui/Button";
import { exitMaintenance } from "../lib/maintenance";
import { http } from "../lib/api";

/**
 * 503 / `MAINTENANCE` takeover: full-screen, honest about what is happening,
 * and still offers the emergency number.
 */
export function MaintenanceScreen() {
  const [checking, setChecking] = useState(false);

  const retry = useCallback(async () => {
    setChecking(true);
    try {
      await http.get<{ status: string }>("/health");
      exitMaintenance();
    } catch {
      /* still down */
    } finally {
      setChecking(false);
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 py-16">
      <div className="w-full max-w-lg rounded-card border border-line bg-surface p-8 text-center shadow-card">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary-ink">
          <Stethoscope className="h-7 w-7" aria-hidden="true" />
        </span>
        <p className="label-eyebrow mt-5">Scheduled maintenance</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
          We are tuning MediAI
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The platform is temporarily read-only while we apply updates. Bookings, records and
          payments resume automatically — nothing is lost.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button onClick={retry} loading={checking} fullWidth iconLeft={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
            {checking ? "Checking…" : "Check again"}
          </Button>
          <a
            href="tel:112"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-accent/40 bg-accent-soft text-sm font-medium text-accent-ink transition hover:bg-accent/10"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            Emergency? Call 112
          </a>
        </div>
        <p className="mt-5 flex items-center justify-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-muted">
          {checking ? <Spinner className="h-3 w-3" /> : null}
          code · MAINTENANCE
        </p>
      </div>
    </div>
  );
}
