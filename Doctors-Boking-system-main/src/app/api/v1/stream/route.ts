import { NextResponse } from "next/server";
import { api } from "@/server/middleware/handler";
import { requireAuth } from "@/server/middleware/auth";
import { subscribe } from "@/server/realtime/hub";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Heartbeat cadence from the SSE contract (§ docs/API.md): ~25 s. */
const HEARTBEAT_MS = 25_000;
const encoder = new TextEncoder();

/**
 * GET /api/v1/stream — Server-Sent Events (the Socket.IO replacement).
 *
 * Auth via the `mediai_at` cookie (EventSource sends cookies same-origin).
 * Events: `notification`, `message`, `typing`, `ping`.
 *
 * The hub holds one `ReadableStream` per open connection per user, so any
 * service can `publish(userId, event, payload)` and it fans out to every open
 * tab of that user. This handler only adds the per-connection `ping` heartbeat
 * and ties all cleanup to the connection lifetime: when the client goes away
 * Next.js cancels the response body, which stops the timer and unsubscribes.
 */
export const GET = api(
  async (req) => {
    const user = await requireAuth(req);

    const subscription = subscribe(user.id);
    const reader = subscription.stream.getReader();

    let closed = false;
    let push: ((chunk: Uint8Array) => void) | null = null;

    const heartbeat = setInterval(() => {
      if (closed || !push) return;
      try {
        push(encoder.encode(`event: ping\ndata: {"ok":true}\n\n`));
      } catch {
        /* stream already torn down */
      }
    }, HEARTBEAT_MS);
    (heartbeat as unknown as { unref?: () => void }).unref?.();

    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        push = (chunk) => controller.enqueue(chunk);
      },
      async pull(controller) {
        try {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          controller.enqueue(value);
        } catch {
          controller.error(new Error("stream closed"));
        }
      },
      cancel(reason) {
        closed = true;
        clearInterval(heartbeat);
        subscription.close();
        void reader.cancel(reason).catch(() => undefined);
      },
    });

    return new NextResponse(body, {
      status: 200,
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive",
        "x-accel-buffering": "no",
      },
    });
  },
  { limit: false, maintenance: false }
);
