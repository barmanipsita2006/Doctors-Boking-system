/**
 * Realtime transport — Server-Sent Events over `GET /api/v1/stream`.
 *
 * The old Socket.IO transport is gone (docs/API.md §"Socket.IO replaced by
 * SSE"): the browser's native `EventSource` reconnects by itself and reuses
 * the same HTTP-only auth cookies, so this module only has to
 *
 *   1. open one connection per app instance,
 *   2. fan the four documented events out (`notification`, `message`,
 *      `typing`, `ping`),
 *   3. declare failure when the stream never opens, so `lib/realtime.tsx`
 *      can drop to the documented 30-second polling fallback.
 */

export type StreamState = "connecting" | "open" | "failed";

export interface StreamHandlers {
  onNotification?: (payload: unknown) => void;
  onMessage?: (payload: unknown) => void;
  onTyping?: (payload: unknown) => void;
  onPing?: () => void;
  onStateChange?: (state: StreamState) => void;
}

const STREAM_PATH = "/api/v1/stream";
/** If the endpoint has not answered `open` in this long, treat it as down. */
const OPEN_TIMEOUT_MS = 6000;

interface ActiveStream {
  source: EventSource;
  close(): void;
}

let active: ActiveStream | null = null;

function parse(raw: string): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/**
 * Opens the event stream. Returns a cleanup function; calling it (or opening
 * a second stream) closes the previous connection. Never throws — a missing
 * endpoint simply resolves to `failed` so the caller starts polling.
 */
export function openStream(handlers: StreamHandlers): () => void {
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    handlers.onStateChange?.("failed");
    return () => {};
  }

  active?.close();

  const source = new EventSource(STREAM_PATH, { withCredentials: true });
  let opened = false;
  let closed = false;
  let state: StreamState = "connecting";

  const setState = (next: StreamState) => {
    if (closed || state === next) return;
    state = next;
    handlers.onStateChange?.(next);
  };

  const fail = () => {
    if (closed) return;
    setState("failed");
    cleanup();
  };

  const watchdog = window.setTimeout(() => {
    if (!opened) fail();
  }, OPEN_TIMEOUT_MS);

  const onOpen = () => {
    opened = true;
    setState("open");
  };

  const make = (event: string, run: (payload: unknown) => void) => (e: MessageEvent<string>) => {
    opened = true;
    setState("open");
    const payload = parse(e.data);
    if (payload !== null) run(payload);
  };

  const listeners: Array<[string, EventListener]> = [
    ["open", onOpen as EventListener],
    [
      "notification",
      make("notification", (payload) => handlers.onNotification?.(payload)) as EventListener,
    ],
    ["message", make("message", (payload) => handlers.onMessage?.(payload)) as EventListener],
    [
      "typing",
      make("typing", (payload) => handlers.onTyping?.(payload)) as EventListener,
    ],
    ["ping", (() => handlers.onPing?.()) as EventListener],
  ];

  for (const [event, listener] of listeners) source.addEventListener(event, listener);

  source.addEventListener("error", () => {
    // `EventSource` retries by itself while READYState is CONNECTING; once the
    // browser gives up (HTTP error, dead endpoint) it reports CLOSED.
    if (source.readyState === EventSource.CLOSED) fail();
    else if (!opened) setState("connecting");
  });

  function cleanup(): void {
    if (closed) return;
    closed = true;
    window.clearTimeout(watchdog);
    for (const [event, listener] of listeners) source.removeEventListener(event, listener);
    source.close();
    if (active?.source === source) active = null;
  }

  active = { source, close: cleanup };
  return cleanup;
}

/** Whether an SSE connection is currently registered (dev introspection). */
export function hasActiveStream(): boolean {
  return active !== null;
}
