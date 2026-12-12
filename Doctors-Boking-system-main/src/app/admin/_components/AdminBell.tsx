"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Inbox, Radio } from "lucide-react";
import { qk } from "@/lib/queryKeys";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  fetchRecentNotifications,
  fetchUnreadCount,
  markAllRead,
} from "../_lib/api";

type Transport = "connecting" | "sse" | "poll";

const POLL_INTERVAL_MS = 30_000;

/**
 * Notification bell for the ops console.
 *
 * Primary channel: `EventSource` on `GET /api/v1/stream` (cookie auth,
 * automatic browser reconnection; `notification` and `ping` events reset the
 * connection state). Whenever the stream is unavailable the unread badge falls
 * back to a 30-second poll of `GET /notifications?unread=true`.
 */
export function AdminBell() {
  const [open, setOpen] = useState(false);
  const [transport, setTransport] = useState<Transport>("connecting");
  const panelRef = useRef<HTMLDivElement | null>(null);
  const queryClient = useQueryClient();

  // ── SSE ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      setTransport("poll");
      return;
    }

    const source = new EventSource("/api/v1/stream");

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: qk.notifications.unread });
      void queryClient.invalidateQueries({ queryKey: qk.notifications.list });
    };

    source.onopen = () => setTransport("sse");
    source.addEventListener("notification", refresh);
    source.addEventListener("message", refresh);
    source.addEventListener("ping", () => setTransport("sse"));
    source.onerror = () => {
      // EventSource retries on its own; polling keeps the badge honest meanwhile.
      setTransport("poll");
    };

    return () => {
      source.close();
    };
  }, [queryClient]);

  const unreadQuery = useQuery({
    queryKey: qk.notifications.unread,
    queryFn: fetchUnreadCount,
    refetchInterval: transport === "sse" ? false : POLL_INTERVAL_MS,
    staleTime: 5_000,
    retry: false,
  });

  const listQuery = useQuery({
    queryKey: qk.notifications.list,
    queryFn: () => fetchRecentNotifications(8),
    enabled: open,
    retry: false,
  });

  const markAll = useMutation({
    mutationFn: markAllRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.notifications.unread });
      void queryClient.invalidateQueries({ queryKey: qk.notifications.list });
    },
    onError: () => {
      /* surfaced by the list refetch failure, if any */
    },
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false);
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

  const unread = unreadQuery.data ?? 0;
  const notifications = listQuery.data?.data ?? [];
  const transportLabel =
    transport === "sse" ? "Live updates (SSE)" : transport === "poll" ? "Polling every 30s" : "Connecting…";

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        onClick={() => setOpen((value) => !value)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:border-primary/40 hover:text-ink"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread > 0 ? (
          <span
            key={unread}
            className="tabular absolute -right-1.5 -top-1.5 flex h-4 min-w-[1.15rem] items-center justify-center rounded-pill bg-accent px-1 text-[0.65rem] font-semibold text-white animate-bell-pop"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-11 z-40 w-[min(23rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-line bg-surface shadow-pop animate-slide-up"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="label-eyebrow flex items-center gap-1.5">
              <Radio
                className={cn("h-3.5 w-3.5", transport === "sse" ? "text-primary-ink" : "text-marigold")}
                aria-hidden="true"
              />
              {transportLabel}
            </p>
            <button
              type="button"
              onClick={() => markAll.mutate()}
              disabled={unread === 0 || markAll.isPending}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink transition hover:underline disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all read
            </button>
          </div>

          <div className="max-h-[60vh] overflow-y-auto">
            {listQuery.isPending ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="space-y-1.5 rounded-lg border border-line p-3">
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                ))}
              </div>
            ) : listQuery.isError ? (
              <div className="p-3">
                <ErrorState error={listQuery.error} onRetry={() => listQuery.refetch()} compact />
              </div>
            ) : notifications.length === 0 ? (
              <EmptyState
                className="border-0 shadow-none"
                title="No notifications yet"
                description="Verifications, refunds and booking events surface here as they happen."
                icon={<Inbox className="h-6 w-6" aria-hidden="true" />}
              />
            ) : (
              <ul className="divide-y divide-line">
                {notifications.map((item) => (
                  <li
                    key={item.id}
                    className={cn("px-4 py-3", item.readAt === null && "bg-primary-soft/40")}
                  >
                    <p className="text-sm font-medium leading-snug text-ink">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">{item.body}</p>
                    <p className="ops-mono mt-1 uppercase tracking-[0.14em] text-muted">
                      {relativeTime(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="border-t border-line px-4 py-2 text-[0.7rem] text-muted">
            Pushed over <code className="font-mono">GET /api/v1/stream</code>
            {transport !== "sse" ? " · falling back to 30s polling" : ""}
          </p>
        </div>
      ) : null}

      {/* Connection state, announced politely for assistive tech. */}
      <span className="sr-only" role="status" aria-live="polite">
        {transportLabel}
      </span>
    </div>
  );
}
