import { api } from "@/server/middleware/handler";
import { NextResponse } from "next/server";
import { openApiSpec } from "@/server/docs/openapi";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/openapi.json — the machine-readable spec (§63). */
export const GET = api(
  async () => NextResponse.json(openApiSpec, { headers: { "cache-control": "public, max-age=60" } }),
  { maintenance: false }
);
