import type { NextRequest, NextResponse } from "next/server";
import { ERROR_CODES } from "@mediai/shared-types";
import { authenticate, type SessionUser } from "./auth";
import { rateLimit, type RateLimitBucket } from "./rateLimit";
import { fail, handleError } from "../lib/response";
import { getSetting } from "../services/setting.service";

/**
 * Route handler wrapper: rate limiting (default bucket + per-operation
 * bucket) → maintenance gate → your handler, with every throw mapped onto the
 * standard error envelope.
 *
 * Handlers keep the Next.js signature `(req, ctx) => NextResponse` and stay
 * directly callable from tests.
 */

export interface RouteCtx {
  params: Promise<Record<string, string>>;
}

export type RouteHandler = (
  req: NextRequest,
  ctx: RouteCtx
) => Promise<NextResponse> | NextResponse;

export interface ApiOptions {
  /** Per-operation rate-limit bucket; the default bucket always applies. */
  rateLimit?: RateLimitBucket;
  /** Set false for public/meta routes that bypass the maintenance gate. */
  maintenance?: boolean;
  /** Set false to skip rate limiting entirely (SSE streams). */
  limit?: boolean;
}

const MAINTENANCE_MESSAGE =
  "We'll be back shortly. The platform is currently undergoing maintenance.";

/** Maintenance gate (§93): 503 MAINTENANCE for everyone except ADMIN. */
async function maintenanceGate(req: NextRequest): Promise<NextResponse | null> {
  if (req.nextUrl.pathname.startsWith("/api/v1/admin")) return null;
  try {
    const enabled = await getSetting<boolean>("maintenance_mode", false);
    if (!enabled) return null;
    const user: SessionUser | null = await authenticate(req);
    if (user?.role === "ADMIN") return null;
    return fail(ERROR_CODES.MAINTENANCE, MAINTENANCE_MESSAGE, 503);
  } catch {
    return null;
  }
}

export function api(handler: RouteHandler, options: ApiOptions = {}): RouteHandler {
  return async (req: NextRequest, ctx: RouteCtx): Promise<NextResponse> => {
    let limitHeaders: Record<string, string> | null = null;

    if (options.limit !== false) {
      const all = rateLimit(req, "default");
      if (all.limited) return all.limited;
      limitHeaders = all.headers;
      if (options.rateLimit) {
        const op = rateLimit(req, options.rateLimit);
        if (op.limited) return op.limited;
        Object.assign(limitHeaders, op.headers);
      }
    }

    const applyHeaders = (res: NextResponse): NextResponse => {
      if (limitHeaders) {
        for (const [k, v] of Object.entries(limitHeaders)) {
          if (!res.headers.has(k)) res.headers.set(k, v);
        }
      }
      return res;
    };

    try {
      if (options.maintenance !== false) {
        const gated = await maintenanceGate(req);
        if (gated) return applyHeaders(gated);
      }
      return applyHeaders(await handler(req, ctx));
    } catch (err) {
      return applyHeaders(handleError(err));
    }
  };
}
