"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "../../lib/api";
import { qk } from "../../lib/queryKeys";
import type { LoginResponse, SessionUser } from "../../lib/types";
import type { RegisterPatientInput } from "@mediai/validation";
import { HeartPulse } from "lucide-react";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  user: SessionUser | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<SessionUser>;
  registerPatient: (input: RegisterPatientInput) => Promise<SessionUser>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: qk.auth.me,
    queryFn: () => http.get<SessionUser>("/auth/me"),
    // A 401 here simply means "not signed in" — never retry it.
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });

  const loginMutation = useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      http.post<LoginResponse>("/auth/login", input),
    onSuccess: (response) => {
      queryClient.setQueryData(qk.auth.me, response.user);
      void queryClient.invalidateQueries();
    },
  });

  const registerMutation = useMutation({
    mutationFn: (input: RegisterPatientInput) =>
      http.post<LoginResponse>("/auth/register/patient", input),
    onSuccess: (response) => {
      queryClient.setQueryData(qk.auth.me, response.user);
      void queryClient.invalidateQueries();
    },
  });

  const login = useCallback(
    (email: string, password: string) => loginMutation.mutateAsync({ email, password }).then((r) => r.user),
    [loginMutation]
  );

  const registerPatient = useCallback(
    (input: RegisterPatientInput) => registerMutation.mutateAsync(input).then((r) => r.user),
    [registerMutation]
  );

  const logout = useCallback(async () => {
    try {
      await http.post<null>("/auth/logout");
    } finally {
      queryClient.setQueryData(qk.auth.me, null);
      queryClient.clear();
    }
  }, [queryClient]);

  const reload = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: qk.auth.me });
  }, [queryClient]);

  const user = sessionQuery.data ?? null;
  const status: AuthStatus = sessionQuery.isPending
    ? "loading"
    : sessionQuery.data
      ? "authenticated"
      : "anonymous";

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, registerPatient, logout, reload }),
    [user, status, login, registerPatient, logout, reload]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

/** Full-screen wait state while the session is resolving. */
export function AuthSplash() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white">
        <HeartPulse className="h-6 w-6" aria-hidden="true" />
        <span className="absolute inset-0 animate-ping rounded-xl ring-2 ring-primary/30" aria-hidden="true" />
      </span>
      <p className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted">
        Checking your session
      </p>
    </div>
  );
}

/** Sends anonymous visitors to /login?next=… and keeps painting while it happens. */
function RedirectToLogin({ next }: { next: string }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [router, next]);

  return <AuthSplash />;
}

/** Current location as `/path?query` — avoids useSearchParams in the shell. */
function useCurrentNext(): string {
  const pathname = usePathname();
  if (typeof window === "undefined") return pathname;
  return `${pathname}${window.location.search}`;
}

/** Requires a signed-in account; preserves the destination across login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const next = useCurrentNext();

  if (status === "loading") return <AuthSplash />;
  if (status === "anonymous") return <RedirectToLogin next={next} />;
  return <>{children}</>;
}

/** Role gate for patient-only surfaces (dashboard, records, payments…). */
export function RequireRole({ children, roles = ["PATIENT"] }: { children: ReactNode; roles?: string[] }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const next = useCurrentNext();

  useEffect(() => {
    if (status === "anonymous") router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [status, router, next]);

  if (status === "loading") return <AuthSplash />;
  if (status === "anonymous") return <AuthSplash />;
  if (user && !roles.includes(user.role)) {
    return <RedirectToHome />;
  }
  return <>{children}</>;
}

function RedirectToHome() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return <AuthSplash />;
}
