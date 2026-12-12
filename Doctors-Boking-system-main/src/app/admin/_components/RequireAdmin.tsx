"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { qk } from "@/lib/queryKeys";
import { fetchMe } from "../_lib/api";

/**
 * Role gate for every `/admin/*` route: `GET /auth/me` must resolve with
 * `role === "ADMIN"` (the axios interceptor already tried
 * `POST /auth/refresh` once on a 401), otherwise we bounce to /admin/login.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const router = useRouter();

  const me = useQuery({
    queryKey: qk.auth.me,
    queryFn: fetchMe,
    retry: false,
    staleTime: 60_000,
  });

  const authorized = me.data?.role === "ADMIN";

  useEffect(() => {
    if (me.isError || (me.isSuccess && !authorized)) {
      router.replace("/admin/login");
    }
  }, [me.isError, me.isSuccess, authorized, router]);

  // Render children while the session resolves: each page owns its loading
  // state, and a server-rendered `notFound()` must be allowed to throw here —
  // swallowing children while pending would stream a 200 for every 404.
  if (me.isError || (me.isSuccess && !authorized)) {
    return (
      <div
        role="status"
        className="card flex flex-col items-center gap-3 px-6 py-16 text-center"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-marigold-soft text-marigold-ink">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold text-ink">Admins only — redirecting to sign-in…</p>
        <p className="text-sm text-muted">
          {me.isError ? "Your session couldn’t be verified." : "Your session doesn’t have the ADMIN role."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
