import { ok } from "@/server/lib/response";
import { api } from "@/server/middleware/handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Liveness probe — no auth, no DB (bypasses the maintenance gate on purpose). */
export const GET = api(async () => ok({ status: "up", uptime: process.uptime() }), {
  maintenance: false,
});
