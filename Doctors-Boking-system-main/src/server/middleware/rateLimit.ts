import type { NextRequest, NextResponse } from "next/server";
import { ERROR_CODES } from "@mediai/shared-types";
import { RATE_LIMITS } from "../config/constants";
import { verifyAccessToken } from "../lib/jwt";
import { fail } from "../lib/response";

/**
 * Small in-memory sliding-window rate limiter (§74) — the express-rate-limit
 * replacement. Keys prefer the authenticated user id (limits follow the
 * account) and fall back to the client IP. Headers follow the standard
 * `ratelimit-*` scheme; 429 responses carry the RATE_LIMITED envelope.
 *
 * Under Vitest every cap is multiplied by 10 so legitimate test flows never
 * trip the limiter (the code path itself still runs).
 */

export type RateLimitBucket = keyof typeof RATE_LIMITS;

interface Entry {
  count: number;
  resetAt: number;
}

const store = new Map<string, Entry>();

function testFactor(): number {
  return process.env.VITEST ? 10 : 1;
}

/** user id ?? ip (§ rate-limit key policy). */
export function clientKey(req: NextRequest): string {
  const header = req.headers.get("authorization");
  const cookieToken = req.cookies.get("mediai_at")?.value;
  const token = cookieToken ?? (header?.startsWith("Bearer ") ? header.slice(7) : null);
  if (token) {
    try {
      return verifyAccessToken(token).sub;
    } catch {
      /* fall through to ip */
    }
  }
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "anonymous";
  return req.headers.get("x-real-ip") ?? "local";
}

export interface RateLimitResult {
  /** Non-null when the request is over the limit — return it directly. */
  limited: NextResponse | null;
  /** Standard headers to copy onto the (successful) response. */
  headers: Record<string, string>;
}

/** Consumes one unit from `bucket` for this client. */
export function rateLimit(req: NextRequest, bucket: RateLimitBucket): RateLimitResult {
  const config = RATE_LIMITS[bucket];
  const max = config.max * testFactor();
  const key = `${bucket}:${clientKey(req)}`;
  const now = Date.now();

  if (store.size > 5000) {
    for (const [k, v] of store) if (v.resetAt <= now) store.delete(k);
  }

  let entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + config.windowMs };
    store.set(key, entry);
  }
  entry.count += 1;

  const headers: Record<string, string> = {
    "ratelimit-limit": String(max),
    "ratelimit-remaining": String(Math.max(0, max - entry.count)),
    "ratelimit-reset": String(Math.max(0, Math.ceil((entry.resetAt - now) / 1000))),
  };

  if (entry.count > max) {
    const res = fail(
      ERROR_CODES.RATE_LIMITED,
      "Too many requests, please try again later",
      429
    );
    for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
    res.headers.set("retry-after", String(Math.ceil((entry.resetAt - now) / 1000)));
    return { limited: res, headers };
  }

  return { limited: null, headers };
}

/** Test hook — clears all buckets between runs. */
export function resetRateLimits(): void {
  store.clear();
}
