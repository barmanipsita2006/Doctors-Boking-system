"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { http } from "@/lib/api";
import type { SessionUser } from "@/lib/types";
import { dk } from "./keys";

export const DOCTOR_LOGIN = "/doctor/login";
export const DOCTOR_HOME = "/doctor/dashboard";

/**
 * `GET /auth/me` — the single source of truth for the portal guard.
 * The axios client already performs the documented single refresh-on-401
 * before this query is allowed to fail.
 */
export function useDoctorSession(): UseQueryResult<SessionUser, unknown> {
  return useQuery({
    queryKey: dk.me,
    queryFn: () => http.get<SessionUser>("/auth/me"),
    retry: false,
    staleTime: 60_000,
  });
}

export function isDoctor(user: SessionUser | undefined | null): boolean {
  return user?.role === "DOCTOR";
}

/** `PENDING_VERIFICATION | VERIFIED | REJECTED | SUSPENDED` (null if absent). */
export function doctorVerificationStatus(
  user: SessionUser | undefined | null
): string | null {
  return user?.doctor?.status ?? null;
}
