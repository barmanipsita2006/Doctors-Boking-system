import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { qk } from "./queryKeys";
import { openStream } from "./stream";

/**
 * Realtime provider.
 *
 * Preferred transport: SSE (`GET /api/v1/stream`, cookie auth, native
 * `EventSource`). Fallback: poll `GET /notifications?unread=true` every 30
 * seconds whenever the stream errors or never opens. The active transport is
 * exposed so the UI can label it honestly (the assistant page shows it).
 */
export type RealtimeTransport =
  | "idle"
  | "connecting"
  | "sse"
  /** @deprecated Socket.IO is gone; kept so older surfaces still type-check. */
  | "socket"
  | "polling";

interface RealtimeContextValue {
  transport: RealtimeTransport;
}

const RealtimeContext = createContext<RealtimeContextValue>({ transport: "idle" });

export const POLL_INTERVAL_MS = 30_000;

export function RealtimeProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [transport, setTransport] = useState<RealtimeTransport>("idle");

  useEffect(() => {
    if (!enabled) {
      setTransport("idle");
      return;
    }

    let cancelled = false;
    setTransport("connecting");

    const refreshCaches = () => {
      void queryClient.invalidateQueries({ queryKey: qk.notifications.list });
      void queryClient.invalidateQueries({ queryKey: qk.notifications.unread });
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
      void queryClient.invalidateQueries({ queryKey: qk.dashboard });
    };

    const cleanup = openStream({
      onNotification: refreshCaches,
      onMessage: () => {
        void queryClient.invalidateQueries({ queryKey: qk.ai.conversations });
      },
      onTyping: () => {
        /* presence only — no cache to invalidate */
      },
      onPing: () => {
        if (!cancelled) setTransport((current) => (current === "polling" ? current : "sse"));
      },
      onStateChange: (state) => {
        if (cancelled) return;
        setTransport(state === "open" ? "sse" : state === "failed" ? "polling" : "connecting");
      },
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [enabled, queryClient]);

  // Polling fallback — keeps the bell badge and chat surfaces fresh.
  useEffect(() => {
    if (!enabled || transport === "sse" || transport === "connecting") return;
    const id = window.setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: qk.notifications.unread });
      void queryClient.invalidateQueries({ queryKey: qk.notifications.list });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [enabled, transport, queryClient]);

  return (
    <RealtimeContext.Provider value={{ transport }}>{children}</RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextValue {
  return useContext(RealtimeContext);
}
