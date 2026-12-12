"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Radio } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { MaintenanceScreen } from "@/components/MaintenanceScreen";
import { useMaintenanceMode } from "@/lib/maintenance";
import { useTheme } from "@/lib/theme";
import { http } from "@/lib/api";
import type { SessionUser } from "@/lib/types";
import type { DoctorStats } from "../types";
import { dk } from "../lib/keys";
import { useDoctorSession } from "../lib/session";
import { RequireDoctor } from "./RequireDoctor";
import { PortalSidebar } from "./PortalSidebar";
import { PortalThemeToggle } from "./PortalThemeToggle";
import { NotificationsBell } from "./NotificationsBell";
import { usePortalStream } from "./usePortalStream";

const TITLES: Array<{ test: RegExp; title: string; crumb: string }> = [
  { test: /^\/doctor\/dashboard$/, title: "Console overview", crumb: "Dashboard" },
  { test: /^\/doctor\/appointments\/[^/]+/, title: "Appointment chart", crumb: "Appointments" },
  { test: /^\/doctor\/appointments$/, title: "Appointment desk", crumb: "Appointments" },
  { test: /^\/doctor\/schedule$/, title: "Weekly schedule", crumb: "Schedule" },
  { test: /^\/doctor\/patients\/[^/]+/, title: "Patient record", crumb: "Patients" },
  { test: /^\/doctor\/patients$/, title: "Patient panel", crumb: "Patients" },
  { test: /^\/doctor\/prescriptions\/new/, title: "Write prescription", crumb: "Prescriptions" },
  { test: /^\/doctor\/prescriptions\/[^/]+/, title: "Prescription", crumb: "Prescriptions" },
  { test: /^\/doctor\/prescriptions$/, title: "Prescription archive", crumb: "Prescriptions" },
  { test: /^\/doctor\/chat$/, title: "Secure messages", crumb: "Messages" },
  { test: /^\/doctor\/profile$/, title: "Profile & fees", crumb: "Profile" },
];

/**
 * Portal shell: dark ink sidebar + parchment content, top bar with the user
 * chip, live notification bell and the light/dark switch.
 *
 * Hosts the SSE stream for the whole portal, the `RequireDoctor` guard, the
 * 503 `MAINTENANCE` takeover and the route transition.
 */
export function DoctorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const maintenance = useMaintenanceMode();
  const { preference, setPreference } = useTheme();
  const session = useDoctorSession();
  const user: SessionUser | undefined = session.data;

  // Light is the console default; once a choice is made it is persisted in
  // the shared `mediai.theme` key (class strategy on <html>).
  useEffect(() => {
    try {
      if (!localStorage.getItem("mediai.theme") && preference !== "light") setPreference("light");
    } catch {
      /* storage unavailable — ThemeProvider falls back to session-only */
    }
  }, [preference, setPreference]);

  const stats = useQuery({
    queryKey: dk.stats,
    queryFn: () => http.get<DoctorStats>("/appointments/stats"),
    enabled: user?.role === "DOCTOR" && !maintenance,
    staleTime: 20_000,
  });

  const { transport } = usePortalStream(user?.role === "DOCTOR" && !maintenance);

  useEffect(() => setDrawer(false), [pathname]);

  const heading = useMemo(() => {
    const hit = TITLES.find((entry) => entry.test.test(pathname));
    return hit ?? { title: "Doctor portal", crumb: "Portal" };
  }, [pathname]);

  const loginRoute = pathname === "/doctor/login";

  if (loginRoute) {
    return (
      <RequireDoctor>
        <div className="doc-shell doc-page">{children}</div>
      </RequireDoctor>
    );
  }

  if (maintenance) return <MaintenanceScreen />;

  return (
    <RequireDoctor>
      <div className="doc-shell">
        {drawer ? (
          <button
            type="button"
            className="doc-scrim"
            aria-label="Close navigation"
            onClick={() => setDrawer(false)}
          />
        ) : null}

        <PortalSidebar
          user={user}
          open={drawer}
          onClose={() => setDrawer(false)}
          pendingRequests={stats.data?.pendingRequests}
        />

        <div className="doc-body">
          <header className="doc-topbar no-print">
            <button
              type="button"
              onClick={() => setDrawer((value) => !value)}
              aria-label={drawer ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={drawer}
              aria-controls="portal-rail"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-ink lg:hidden"
            >
              {drawer ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>

            <div className="min-w-0 flex-1">
              <p className="label-eyebrow truncate">
                <Link href="/doctor/dashboard" className="hover:text-primary-ink">
                  MediAI
                </Link>
                <span className="mx-1.5">/</span>
                {heading.crumb}
              </p>
              <h1 className="truncate font-display text-lg font-semibold leading-tight tracking-tight text-ink">
                {heading.title}
              </h1>
            </div>

            <span
              className={cn(
                "hidden items-center gap-1.5 rounded-pill border px-2.5 py-1 font-mono text-[0.62rem] uppercase tracking-[0.14em] sm:inline-flex",
                transport === "stream"
                  ? "border-primary/30 bg-primary-soft text-primary-ink"
                  : "border-line bg-surface-2 text-muted"
              )}
              title={`Realtime transport: ${transport}`}
            >
              <Radio
                className={cn("h-3 w-3", transport === "stream" && "text-primary animate-pulse")}
                aria-hidden="true"
              />
              {transport === "stream" ? "Live" : transport === "polling" ? "30s poll" : "Offline"}
            </span>

            <NotificationsBell transport={transport} />
            <PortalThemeToggle />

            <Link
              href="/doctor/profile"
              className="hidden items-center gap-2 rounded-lg border border-line bg-surface py-1 pl-1 pr-3 transition-colors hover:border-primary/50 sm:flex"
              aria-label="Open your profile"
            >
              <Avatar name={user?.fullName ?? "Doctor"} src={user?.avatarUrl} size="sm" />
              <span className="min-w-0 text-left">
                <span className="block max-w-[9rem] truncate text-sm font-medium leading-tight text-ink">
                  {user?.fullName ?? "—"}
                </span>
                <span className="block font-mono text-[0.6rem] uppercase tracking-[0.14em] text-muted">
                  {user?.doctor?.status === "PENDING_VERIFICATION" ? "Awaiting approval" : "Verified doctor"}
                </span>
              </span>
            </Link>
          </header>

          <main id="main-content" className="doc-main">
            <div key={pathname} className="doc-page">
              {children}
            </div>
          </main>
        </div>
      </div>
    </RequireDoctor>
  );
}
