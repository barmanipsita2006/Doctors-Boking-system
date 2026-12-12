"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { NotificationDto, NotificationListResponse } from "@/lib/types";
import { dk } from "../lib/keys";
import type { Transport } from "../types";

const LIVE_INTERVAL_MS = 30_000;

export interface NotificationsBellProps {
  transport: Transport;
}

/**
 * Notification bell for the console.
 *
 * Counts come from `GET /notifications?unread=true`. When the SSE stream is
 * up the store invalidates on every push; when it is not, we fall back to an
 * explicit 30 s poll and label the panel honestly.
 */
export function NotificationsBell({ transport }: NotificationsBellProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const queryClient = useQueryClient();
  const live = transport === "stream";

  const unreadQuery = useQuery({
    queryKey: dk.unread,
    queryFn: () =>
      http.get<NotificationListResponse>("/notifications", { params: { unread: true, limit: 1 } }),
    select: (response) => response.unreadCount,
    staleTime: 4_000,
    refetchInterval: live ? false : LIVE_INTERVAL_MS,
  });

  const listQuery = useQuery({
    queryKey: dk.notifications,
    queryFn: () => http.get<NotificationListResponse>("/notifications", { params: { limit: 12 } }),
    enabled: open,
    refetchInterval: open && !live ? LIVE_INTERVAL_MS : false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: dk.notifications });
    void queryClient.invalidateQueries({ queryKey: dk.unread });
  };

  const markAll = useMutation({ mutationFn: () => http.patch<null>("/notifications/read-all"), onSuccess: invalidate });
  const markOne = useMutation({
    mutationFn: (id: string) => http.patch<null>(`/notifications/${id}/read`),
    onSuccess: invalidate,
  });
  const removeOne = useMutation({
    mutationFn: (id: string) => http.delete<null>(`/notifications/${id}`),
    onSuccess: invalidate,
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

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        onClick={() => setOpen((value) => !value)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:border-primary/50 hover:text-ink"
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
          className="absolute right-0 top-11 z-40 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-line bg-surface shadow-pop animate-slide-up"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <p className="label-eyebrow">
              Notifications
              <span className="ml-2 normal-case tracking-normal text-muted/80">
                {live ? "· live" : "· 30s poll"}
              </span>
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
            {listQuery.isLoading ? (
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
                description="Booking requests, reschedule changes and message alerts land here."
              />
            ) : (
              <ul className="divide-y divide-line">
                {notifications.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    onRead={() => markOne.mutate(item.id)}
                    onDelete={() => removeOne.mutate(item.id)}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NotificationRow({
  item,
  onRead,
  onDelete,
}: {
  item: NotificationDto;
  onRead: () => void;
  onDelete: () => void;
}) {
  const appointmentId =
    typeof item.data?.appointmentId === "string" ? item.data.appointmentId : null;
  const conversationId =
    typeof item.data?.conversationId === "string" ? item.data.conversationId : null;
  const href = appointmentId
    ? `/doctor/appointments/${appointmentId}`
    : conversationId
      ? `/doctor/chat?c=${conversationId}`
      : null;
  const unread = item.readAt === null;

  return (
    <li className={cn("group relative px-4 py-3 transition-colors", unread && "bg-primary-soft/40")}>
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
            unread ? "bg-accent" : "bg-transparent"
          )}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-snug text-ink">
            {href ? (
              <Link href={href} onClick={onRead} className="hover:text-primary-ink hover:underline">
                {item.title}
              </Link>
            ) : (
              item.title
            )}
          </p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">{item.body}</p>
          <p className="mt-1 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
            {relativeTime(item.createdAt)}
            {unread ? " · unread" : ""}
          </p>
        </div>
        <div className="flex shrink-0 gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          {unread ? (
            <button
              type="button"
              onClick={onRead}
              aria-label={`Mark "${item.title}" as read`}
              className="rounded p-1 text-muted hover:text-primary-ink"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete notification "${item.title}"`}
            className="rounded p-1 text-muted hover:text-accent-ink"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  );
}
