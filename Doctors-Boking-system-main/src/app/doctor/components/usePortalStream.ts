"use client";

/**
 * Doctor-portal realtime transport.
 *
 * Preferred: `GET /api/v1/stream` (SSE, cookie auth) with the four documented
 * events — `notification`, `message`, `typing`, `ping`.
 * Fallback: 30 s polling of `GET /notifications?unread=true`.
 *
 * The browser's `EventSource` reconnects on its own; if the endpoint keeps
 * failing we stop burning connections and label the UI honestly as
 * "polling" instead of pretending to be live.
 */
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { dk } from "../lib/keys";
import type { ChatMessage, StreamEvent, Transport } from "../types";

const STREAM_URL = "/api/v1/stream";
const POLL_INTERVAL_MS = 30_000;
const MAX_STREAM_ERRORS = 3;

type Listener = (event: StreamEvent) => void;

const listeners = new Set<Listener>();

/** Subscribe to raw stream events (chat uses this for `typing`). */
export function subscribeStream(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(event: StreamEvent): void {
  listeners.forEach((listener) => listener(event));
}

export interface PortalStreamState {
  transport: Transport;
  /** Epoch ms of the last heartbeat/event — drives the "live" indicator. */
  lastBeatAt: number | null;
}

export function usePortalStream(enabled: boolean): PortalStreamState {
  const queryClient = useQueryClient();
  const [transport, setTransport] = useState<Transport>("connecting");
  const [lastBeatAt, setLastBeatAt] = useState<number | null>(null);
  const failuresRef = useRef(0);

  useEffect(() => {
    if (!enabled) {
      setTransport("offline");
      return;
    }

    let source: EventSource | null = null;
    let pollId: number | null = null;
    let closed = false;

    const refreshNotifications = () => {
      void queryClient.invalidateQueries({ queryKey: dk.unread });
      void queryClient.invalidateQueries({ queryKey: dk.notifications });
    };

    const handle = (type: StreamEvent["type"]) => (event: MessageEvent<string>) => {
      failuresRef.current = 0;
      setLastBeatAt(Date.now());
      setTransport("stream");

      if (type === "ping") {
        emit({ type: "ping" });
        return;
      }

      let payload: unknown = null;
      try {
        payload = event.data ? JSON.parse(event.data) : null;
      } catch {
        payload = event.data;
      }

      if (type === "notification") {
        emit({ type: "notification", payload });
        refreshNotifications();
        void queryClient.invalidateQueries({ queryKey: dk.stats });
        void queryClient.invalidateQueries({ queryKey: ["doctor", "appointments"] });
        return;
      }
      if (type === "message") {
        const message = payload as ChatMessage & { conversationId: string };
        emit({ type: "message", payload: message });
        void queryClient.invalidateQueries({ queryKey: dk.conversations });
        const conversationId = message?.conversationId;
        if (conversationId) {
          void queryClient.invalidateQueries({ queryKey: dk.thread(conversationId) });
        }
        return;
      }
      if (type === "typing") {
        emit({
          type: "typing",
          payload: payload as { conversationId: string; isTyping: boolean; userId: string },
        });
      }
    };

    const startPolling = () => {
      if (pollId !== null || closed) return;
      setTransport("polling");
      pollId = window.setInterval(refreshNotifications, POLL_INTERVAL_MS);
      refreshNotifications();
    };

    try {
      source = new EventSource(STREAM_URL, { withCredentials: true });
    } catch {
      startPolling();
      return () => {
        closed = true;
        if (pollId !== null) window.clearInterval(pollId);
      };
    }

    source.addEventListener("open", () => {
      failuresRef.current = 0;
      setTransport("stream");
      setLastBeatAt(Date.now());
    });

    source.addEventListener("notification", handle("notification") as EventListener);
    source.addEventListener("message", handle("message") as EventListener);
    source.addEventListener("typing", handle("typing") as EventListener);
    source.addEventListener("ping", handle("ping") as EventListener);

    source.addEventListener("error", () => {
      if (closed) return;
      failuresRef.current += 1;
      // EventSource retries by itself; after a few failures we fall back to
      // polling and stop hammering the endpoint.
      if (failuresRef.current >= MAX_STREAM_ERRORS) {
        source?.close();
        source = null;
        startPolling();
      }
    });

    return () => {
      closed = true;
      source?.close();
      if (pollId !== null) window.clearInterval(pollId);
    };
  }, [enabled, queryClient]);

  return { transport, lastBeatAt };
}
