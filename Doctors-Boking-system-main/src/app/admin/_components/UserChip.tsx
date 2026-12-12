"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { friendlyMessage } from "@/lib/errors";
import { qk } from "@/lib/queryKeys";
import { fetchMe, logout } from "../_lib/api";

/** Current admin identity + sign-out. Shares the `GET /auth/me` cache. */
export function UserChip() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const chipRef = useRef<HTMLDivElement | null>(null);
  const toast = useToast();

  const me = useQuery({
    queryKey: qk.auth.me,
    queryFn: fetchMe,
    retry: false,
    staleTime: 60_000,
  });

  const signOut = useMutation({
    mutationFn: logout,
    onSettled: (_data, error) => {
      if (error) toast.error("Sign out failed", friendlyMessage(error));
      queryClient.clear();
      router.replace("/admin/login");
    },
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!chipRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (me.isPending) {
    return <Skeleton className="h-9 w-32 rounded-lg" />;
  }

  if (me.isError || !me.data) {
    return (
      <button
        type="button"
        onClick={() => toast.error("Session check failed", friendlyMessage(me.error))}
        className="rounded-lg border border-accent/40 bg-accent-soft px-3 py-2 text-xs font-medium text-accent-ink"
      >
        Session error
      </button>
    );
  }

  const user = me.data;

  return (
    <div className="relative" ref={chipRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-lg border border-line bg-surface py-1 pl-1 pr-2 transition-colors hover:border-primary/40"
      >
        <Avatar name={user.fullName} src={user.avatarUrl} size="sm" className="h-7 w-7 text-[0.65rem]" />
        <span className="hidden text-left sm:block">
          <span className="block max-w-[9rem] truncate text-xs font-semibold leading-tight text-ink">
            {user.fullName}
          </span>
          <span className="ops-mono block text-[0.6rem] uppercase tracking-[0.14em] text-muted">
            {user.role}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-11 z-40 w-64 overflow-hidden rounded-card border border-line bg-surface shadow-pop animate-slide-up"
        >
          <div className="flex items-start gap-3 border-b border-line px-4 py-3">
            <Avatar name={user.fullName} src={user.avatarUrl} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
              <span className="mt-1.5 inline-flex">
                <Badge variant="primary" icon={<ShieldCheck className="h-3 w-3" aria-hidden="true" />}>
                  {user.role}
                </Badge>
              </span>
            </div>
          </div>
          <div className="px-2 py-2">
            <button
              type="button"
              role="menuitem"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-soft disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {signOut.isPending ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
