/**
 * In-memory realtime hub — the Socket.IO replacement (§ SSE contract in
 * docs/API.md). Every authenticated browser opens `GET /api/v1/stream`, which
 * subscribes its `ReadableStream` controller here; services `publish` events
 * to a user id and the hub fans them out to that user's open streams.
 *
 * SSE wire format:
 *   event: <notification|message|typing|ping>\n
 *   data: <json>\n\n
 *
 * Single-process only (Next.js dev/prod node server). For multi-instance
 * deploys swap this for Redis pub/sub keeping the same two functions.
 */

type Subscriber = ReadableStreamDefaultController<Uint8Array>;

const encoder = new TextEncoder();
const subscribers = new Map<string, Set<Subscriber>>();

export interface Subscription {
  stream: ReadableStream<Uint8Array>;
  close: () => void;
}

function encode(event: string, data: unknown): Uint8Array {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data ?? null)}\n\n`);
}

/** Opens a subscription for `userId` (one per SSE connection). */
export function subscribe(userId: string): Subscription {
  let controller: ReadableStreamDefaultController<Uint8Array>;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
      let set = subscribers.get(userId);
      if (!set) {
        set = new Set();
        subscribers.set(userId, set);
      }
      set.add(c);
      // Tell the client the stream is live.
      try {
        c.enqueue(encoder.encode(`event: ping\ndata: {"ok":true}\n\n`));
      } catch {
        /* stream already closed */
      }
    },
    cancel() {
      cleanup();
    },
  });

  function cleanup(): void {
    if (closed) return;
    closed = true;
    const set = subscribers.get(userId);
    if (!set) return;
    set.delete(controller!);
    if (set.size === 0) subscribers.delete(userId);
  }

  return { stream, close: cleanup };
}

/** Sends `event` + JSON `payload` to every open stream of `userId`. */
export function publish(userId: string, event: string, payload: unknown): void {
  const set = subscribers.get(userId);
  if (!set || set.size === 0) return;
  const chunk = encode(event, payload);
  for (const controller of [...set]) {
    try {
      controller.enqueue(chunk);
    } catch {
      // Broken pipe — drop the dead subscriber.
      set.delete(controller);
      if (set.size === 0) subscribers.delete(userId);
    }
  }
}

/** Convenience: publish to several users at once (e.g. both chat parties). */
export function publishMany(userIds: string[], event: string, payload: unknown): void {
  for (const id of new Set(userIds)) publish(id, event, payload);
}

/** Active SSE connections for a user (0 = offline). */
export function subscriberCount(userId?: string): number {
  if (userId) return subscribers.get(userId)?.size ?? 0;
  let total = 0;
  for (const set of subscribers.values()) total += set.size;
  return total;
}
