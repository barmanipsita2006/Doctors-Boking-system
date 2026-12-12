"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Construction, Phone, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { exitMaintenance, useMaintenanceMode } from "@/lib/maintenance";
import { http } from "@/lib/api";

/**
 * 503 / `MAINTENANCE` takeover for the admin surface.
 *
 * The shared interceptor flips the maintenance store as soon as any response
 * carries `error.code === "MAINTENANCE"`; the console renders this panel
 * instead of a wall of failed queries — but unlike the patient-facing screen
 * it also offers a way back, because the admin is usually the person who
 * turned maintenance on.
 */
export function MaintenanceGate({ children }: { children: ReactNode }) {
  const maintenance = useMaintenanceMode();
  const [dismissed, setDismissed] = useState(false);
  const router = useRouter();
  const [checking, setChecking] = useState(false);

  if (!maintenance || dismissed) return <>{children}</>;

  const retry = async () => {
    setChecking(true);
    try {
      await http.get<unknown>("/health");
      exitMaintenance();
    } catch {
      /* still on maintenance */
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-6 py-16">
      <div
        role="alert"
        className="w-full max-w-xl rounded-card border border-accent/40 bg-surface p-7 shadow-card"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
          <Construction className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="label-eyebrow mt-4">503 · code MAINTENANCE</p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
          The platform is in maintenance mode
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Every visitor is being answered with <code className="font-mono text-xs">503</code> until
          maintenance is switched off. As an administrator you can still reach the console to turn it
          back off — patients, doctors and guests cannot.
        </p>
        <ul className="mt-4 space-y-1.5 text-sm text-muted">
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-accent-ink">
              ·
            </span>
            Bookings, payments and AI requests are failing right now.
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-accent-ink">
              ·
            </span>
            Emergency calls are unaffected — dial 112.
          </li>
        </ul>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button
            onClick={retry}
            loading={checking}
            iconLeft={<Phone className="h-4 w-4" aria-hidden="true" />}
          >
            {checking ? "Checking /health…" : "Check if it's back"}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              exitMaintenance();
              setDismissed(true);
              router.push("/admin/settings");
            }}
            iconLeft={<Settings2 className="h-4 w-4" aria-hidden="true" />}
          >
            Open settings & turn it off
          </Button>
        </div>
        <p className="mt-5 text-xs text-muted">
          This bypass is admin-only and lasts until the page reloads.
        </p>
      </div>
    </div>
  );
}
