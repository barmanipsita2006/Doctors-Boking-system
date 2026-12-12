"use client";

import { MaintenanceScreen } from "@/components/MaintenanceScreen";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { PageTransition } from "@/components/layout/PageTransition";
import { AuthProvider, useAuth } from "@/features/auth/AuthProvider";
import { RealtimeProvider } from "@/lib/realtime";
import { useMaintenanceMode } from "@/lib/maintenance";
import { useSmoothScroll } from "@/lib/smooth";
import type { ReactNode } from "react";

/**
 * The chrome for every patient route: auth → realtime → maintenance gate →
 * header / main / footer. Kept as one client component so the server layout
 * stays a thin metadata wrapper.
 */
export function PatientShell({ children }: { children: ReactNode }) {
  useSmoothScroll();

  return (
    <AuthProvider>
      <RealtimeGate>
        <MaintenanceGate>
          <div className="flex min-h-screen flex-col">
            <Header />
            <PageTransition>
              <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
                <ErrorBoundary>{children}</ErrorBoundary>
              </main>
            </PageTransition>
            <Footer />
          </div>
        </MaintenanceGate>
      </RealtimeGate>
    </AuthProvider>
  );
}

/** SSE/polling only makes sense once a session exists. */
function RealtimeGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  return (
    <RealtimeProvider enabled={status === "authenticated"}>{children}</RealtimeProvider>
  );
}

/** Any 503 / MAINTENANCE answer takes over the whole surface (§Errors). */
function MaintenanceGate({ children }: { children: ReactNode }) {
  const maintenance = useMaintenanceMode();
  if (maintenance) return <MaintenanceScreen />;
  return <>{children}</>;
}
