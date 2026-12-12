import type { NextRequest } from "next/server";
import type { RouteCtx } from "../middleware/handler";

/** Parses a JSON request body; missing/empty/non-JSON bodies become `{}` so
 * zod produces the standard VALIDATION_ERROR (express.json parity). */
export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  if (req.method === "GET" || req.method === "HEAD") {
    return {} as T;
  }
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return {} as T;
  try {
    const parsed = (await req.json()) as unknown;
    if (parsed && typeof parsed === "object") return parsed as T;
    return {} as T;
  } catch {
    return {} as T;
  }
}

/** A single dynamic path segment, e.g. `/appointments/[id]` → `id`. */
export async function param(ctx: RouteCtx, key: string): Promise<string> {
  const params = await ctx.params;
  const value = params[key];
  if (!value) throw new Error(`Missing route param "${key}"`);
  return value;
}
