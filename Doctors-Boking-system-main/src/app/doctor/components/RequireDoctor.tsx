"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Stethoscope } from "lucide-react";
import { DOCTOR_LOGIN, isDoctor, useDoctorSession } from "../lib/session";

/**
 * Client guard for the whole portal.
 *
 * Route groups are protected with a real `GET /auth/me` check — anything that
 * is not a signed-in DOCTOR (including a PATIENT or ADMIN session that happens
 * to still hold valid cookies) is sent to `/doctor/login`.
 * `/doctor/login` itself renders inside the layout and must never bounce.
 */
export function RequireDoctor({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useDoctorSession();

  const onLoginPage = pathname === "/doctor/login";
  const rejected = !onLoginPage && (session.isError || !isDoctor(session.data));

  useEffect(() => {
    if (rejected) router.replace(DOCTOR_LOGIN);
  }, [rejected, router]);

  if (onLoginPage) return <>{children}</>;

  if (rejected || session.isPending) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-ink">
          <Stethoscope className="h-6 w-6 animate-pulse" aria-hidden="true" />
        </span>
        <p className="label-eyebrow">
          {rejected ? "Redirecting to sign-in" : "Verifying your session"}
        </p>
        <p className="max-w-xs text-center text-sm text-muted">
          {rejected
            ? "This account doesn't have doctor portal access."
            : "Checking credentials with MediAI…"}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
