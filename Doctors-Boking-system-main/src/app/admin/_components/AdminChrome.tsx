"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "@/lib/theme";
import { useMediaQuery } from "../_lib/hooks";
import { MaintenanceGate } from "./MaintenanceGate";
import { RequireAdmin } from "./RequireAdmin";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/**
 * Ops-console chrome for every `/admin/*` route.
 *
 * - `/admin/login` renders bare (no sidebar, no guard).
 * - everything else is wrapped in the guard + maintenance takeover.
 * - theme: light by default, dark persisted (shared ThemeProvider writes the
 *   `mediai.theme` key and toggles the `dark` class on <html>).
 */
export function AdminChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [navOpen, setNavOpen] = useState(false);
  const { setPreference } = useTheme();

  // Light is the console default; an explicit stored choice always wins.
  useEffect(() => {
    try {
      if (!window.localStorage.getItem("mediai.theme")) setPreference("light");
    } catch {
      /* storage blocked — ThemeProvider falls back to "system" */
    }
  }, [setPreference]);

  useEffect(() => setNavOpen(false), [pathname]);

  useEffect(() => {
    if (isDesktop) setNavOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navOpen]);

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  return (
    <MaintenanceGate>
      <div className="ops-shell flex">
        <Sidebar open={navOpen} onClose={() => setNavOpen(false)} isDesktop={isDesktop} />

        {!isDesktop && navOpen ? (
          <div
            className="ops-backdrop"
            aria-hidden="true"
            onClick={() => setNavOpen(false)}
          />
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar onOpenNav={() => setNavOpen(true)} navOpen={navOpen} />
          <main id="main-content" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <RequireAdmin>{children}</RequireAdmin>
          </main>
          <footer className="border-t border-line px-4 py-3 sm:px-6 lg:px-8">
            <p className="ops-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted">
              MediAI admin portal · values sourced from /api/v1 · Asia/Kolkata
            </p>
          </footer>
        </div>
      </div>
    </MaintenanceGate>
  );
}
